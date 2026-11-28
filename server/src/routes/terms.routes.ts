import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, SemesterTerm, NotificationType, EnrollmentApprovalStatus } from '@prisma/client';
import { computeTermDates, generateFullYear } from '../services/termScheduler.service.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { isKnownProgramCode } from '../services/academicConfig.service.js';
import { createNotification, createNotifications } from '../services/notification.service.js';

export const termsRouter = Router();

// GET /api/v1/terms
termsRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const terms = await prisma.academicTerm.findMany({
      orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
    });
    res.json(terms);
  } catch (error) {
    console.error('Fetch terms error:', error);
    res.status(500).json({ error: 'Failed to retrieve academic terms' });
  }
});

/**
 * Accepts `{ academicYear, term, startDate?, endDate? }`. When startDate/endDate
 * are omitted, the default PH calendar schedule is applied for that term.
 */
termsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { academicYear, term, startDate, endDate } = req.body as {
        academicYear?: string;
        term?: string;
        startDate?: string;
        endDate?: string;
      };
      if (!academicYear || !term || !Object.values(SemesterTerm).includes(term as SemesterTerm)) {
        res.status(400).json({
          error: 'academicYear (e.g. 2026-2027) and term (FIRST_SEMESTER, SECOND_SEMESTER, SUMMER) are required',
        });
        return;
      }

      const existing = await prisma.academicTerm.findUnique({
        where: { academicYear_term: { academicYear, term: term as SemesterTerm } },
      });
      if (existing) {
        res.status(409).json({ error: `Term ${academicYear} ${term} already exists` });
        return;
      }

      const created = await prisma.academicTerm.create({
        data: {
          academicYear,
          term: term as SemesterTerm,
          startDate: startDate ? new Date(startDate) : computeTermDates(academicYear, term as SemesterTerm).startDate,
          endDate: endDate ? new Date(endDate) : computeTermDates(academicYear, term as SemesterTerm).endDate,
        },
      });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create term error:', error);
      res.status(500).json({ error: 'Failed to create academic term' });
    }
  }
);

// POST /api/v1/terms/generate-year - Admin creates all 3 terms for an academic year
termsRouter.post(
  '/generate-year',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { academicYear } = req.body as { academicYear?: string };
      if (!academicYear || !/^\d{4}-\d{4}$/.test(academicYear)) {
        res.status(400).json({ error: 'academicYear must be in the format YYYY-YYYY (e.g. 2026-2027)' });
        return;
      }
      const created = await generateFullYear(academicYear);
      const terms = await prisma.academicTerm.findMany({
        orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
      });
      res.json({ created, terms });
    } catch (error) {
      console.error('Generate year terms error:', error);
      res.status(500).json({ error: 'Failed to generate academic year terms' });
    }
  }
);

// PATCH /api/v1/terms/:id - Admin edits an existing term (dates and/or identity)
termsRouter.patch(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { academicYear, term, startDate, endDate, isActive } = req.body as {
        academicYear?: string;
        term?: string;
        startDate?: string;
        endDate?: string;
        isActive?: boolean;
      };

      const existing = await prisma.academicTerm.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Academic term not found' });
        return;
      }

      if (term && !Object.values(SemesterTerm).includes(term as SemesterTerm)) {
        res.status(400).json({ error: 'Invalid term value' });
        return;
      }

      const newYear = academicYear ?? existing.academicYear;
      const newTerm = term ? (term as SemesterTerm) : existing.term;
      if (newYear !== existing.academicYear || newTerm !== existing.term) {
        const conflict = await prisma.academicTerm.findUnique({
          where: { academicYear_term: { academicYear: newYear, term: newTerm } },
        });
        if (conflict && conflict.id !== id) {
          res.status(409).json({ error: `Term ${newYear} ${newTerm} already exists` });
          return;
        }
      }

      const updated = await prisma.academicTerm.update({
        where: { id },
        data: {
          ...(academicYear ? { academicYear } : {}),
          ...(term ? { term: term as SemesterTerm } : {}),
          ...(startDate ? { startDate: new Date(startDate) } : {}),
          ...(endDate ? { endDate: new Date(endDate) } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
      });
      res.json(updated);
    } catch (error) {
      console.error('Update term error:', error);
      res.status(500).json({ error: 'Failed to update academic term' });
    }
  }
);

// PATCH /api/v1/terms/:id/activate - Set exclusively active term
termsRouter.patch(
  '/:id/activate',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const term = await prisma.academicTerm.findUnique({ where: { id } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found' });
        return;
      }

      // Transaction: deactivate all, activate targeted
      const result = await prisma.$transaction([
        prisma.academicTerm.updateMany({
          data: { isActive: false },
        }),
        prisma.academicTerm.update({
          where: { id },
          data: { isActive: true },
        }),
      ]);

      const newActiveTerm = result[1];

      // Only officially enrolled students receive the term's requirement
      // matrix. Active accounts without an enrollment decision are not enrolled
      // for this semester and must wait for an import or an admin late-enroll.
      const enrollments = await prisma.enrollmentRecord.findMany({
        where: {
          termId: newActiveTerm.id,
          isEnrolled: true,
          approvalStatus: EnrollmentApprovalStatus.APPROVED,
          student: { isActive: true, role: UserRole.STUDENT },
        },
        select: { studentId: true, course: true },
      });
      const rows = enrollments
        .map((e) => ({ studentId: e.studentId, course: e.course || '' }))
        .filter((e) => e.course);
      if (rows.length > 0) {
        await RuleEngineService.syncStudentRequirementsBatch(rows, newActiveTerm.id);
      }

      // Provision org custom requirements for enrolled students only.
      const enrolledStudentIds = rows.map((row) => row.studentId);
      const memberships = enrolledStudentIds.length === 0
        ? []
        : await prisma.orgMembership.findMany({
            where: { status: 'ACTIVE', userId: { in: enrolledStudentIds } },
            select: { userId: true, orgId: true },
          });
      if (memberships.length > 0) {
        const orgIds = Array.from(new Set(memberships.map((m) => m.orgId)));
        const orgCustomDefs = await prisma.requirementDefinition.findMany({
          where: { orgId: { in: orgIds } },
          select: { id: true, orgId: true },
        });
        if (orgCustomDefs.length > 0) {
          const defsByOrg = new Map<string, string[]>();
          for (const def of orgCustomDefs) {
            if (!def.orgId) continue;
            const list = defsByOrg.get(def.orgId) ?? [];
            list.push(def.id);
            defsByOrg.set(def.orgId, list);
          }
          const existingOrgReqs = await prisma.studentRequirement.findMany({
            where: {
              studentId: { in: memberships.map((m) => m.userId) },
              requirementId: { in: orgCustomDefs.map((d) => d.id) },
              termId: newActiveTerm.id,
            },
            select: { studentId: true, requirementId: true },
          });
          const existingOrgKeys = new Set(existingOrgReqs.map((r) => `${r.studentId}:${r.requirementId}`));
          const missingOrg: Array<{
            studentId: string;
            requirementId: string;
            termId: string;
            status: 'PENDING';
          }> = [];
          for (const m of memberships) {
            const defs = defsByOrg.get(m.orgId);
            if (!defs) continue;
            for (const defId of defs) {
              const key = `${m.userId}:${defId}`;
              if (existingOrgKeys.has(key)) continue;
              missingOrg.push({
                studentId: m.userId,
                requirementId: defId,
                termId: newActiveTerm.id,
                status: 'PENDING',
              });
            }
          }
          if (missingOrg.length > 0) {
            await prisma.studentRequirement.createMany({ data: missingOrg, skipDuplicates: true });
          }
        }
      }

      res.json(newActiveTerm);
    } catch (error) {
      console.error('Activate term error:', error);
      res.status(500).json({ error: 'Failed to activate academic term' });
    }
  }
);

// PATCH /api/v1/terms/:id/enrollments/:studentId - Enroll or mark a student not enrolled
termsRouter.patch(
  '/:id/enrollments/:studentId',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = String(req.params.id);
      const studentId = String(req.params.studentId);
      const { isEnrolled } = req.body as { isEnrolled?: unknown };
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

      if (typeof isEnrolled !== 'boolean') {
        res.status(400).json({ error: 'isEnrolled must be true or false.' });
        return;
      }
      if (!reason) {
        res.status(400).json({ error: 'A reason is required for every enrollment change.' });
        return;
      }
      if (reason.length > 500) {
        res.status(400).json({ error: 'Enrollment reason must be at most 500 characters.' });
        return;
      }

      const [term, student] = await Promise.all([
        prisma.academicTerm.findUnique({ where: { id: termId } }),
        prisma.user.findFirst({
          where: { id: studentId, role: UserRole.STUDENT },
          include: { profile: true },
        }),
      ]);

      if (!term) {
        res.status(404).json({ error: 'Academic term not found.' });
        return;
      }
      if (!student) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }

      const course = student.profile?.course || '';
      if (!course || !(await isKnownProgramCode(course))) {
        res.status(400).json({
          error: 'Set a valid academic program on the student profile before changing enrollment.',
        });
        return;
      }

      const enrollment = await prisma.$transaction(async (tx) => {
        const existing = await tx.enrollmentRecord.findUnique({
          where: { studentId_termId: { studentId: student.id, termId: term.id } },
        });

        const now = new Date();
        const decision = {
          isEnrolled,
          approvalStatus: isEnrolled
            ? EnrollmentApprovalStatus.APPROVED
            : EnrollmentApprovalStatus.NOT_ENROLLED,
          statusReason: reason,
          source: isEnrolled ? 'LATE_ENROLLMENT' : 'ADMIN_EXCLUSION',
          decidedById: req.user?.userId ?? null,
          decidedAt: now,
          ...(isEnrolled
            ? { idValidatedAt: now, idValidatedById: req.user?.userId ?? null }
            : { idValidatedAt: null, idValidatedById: null }),
        };
        const saved = existing
          ? await tx.enrollmentRecord.update({
              where: { id: existing.id },
              data: decision,
            })
          : await tx.enrollmentRecord.create({
              data: {
                studentId: student.id,
                termId: term.id,
                course,
                yearLevel: student.profile?.yearLevel || '1st Year',
                section: student.profile?.section || 'A',
                ...decision,
              },
            });

        if (isEnrolled) {
          await RuleEngineService.syncStudentRequirements(student.id, course, term.id, tx);
          await RuleEngineService.syncDefaultOrgMemberships(student.id, course, term.id, tx);
        }

        return saved;
      }, { timeout: 30_000 });

      const termLabel = `${term.academicYear} ${term.term}`;
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: isEnrolled ? 'ENROLLMENT_LATE_ADDED' : 'ENROLLMENT_MARKED_NOT_ENROLLED',
          targetEntity: 'EnrollmentRecord',
          targetId: enrollment.id,
          payloadDelta: {
            studentId: student.id,
            schoolId: student.profile?.schoolId || student.loginId,
            termId: term.id,
            term: termLabel,
            isEnrolled,
            reason,
          },
        },
      });

      await createNotification({
        userId: student.id,
        type: NotificationType.ACCOUNT,
        title: isEnrolled ? 'Enrollment Updated' : 'Not Enrolled for This Semester',
        message: isEnrolled
          ? `You are now enrolled for ${termLabel}. Your clearance requirements are ready.`
          : `You are not enrolled for ${termLabel}. Reason: ${reason}. Please contact SAS for assistance.`,
        link: '/student',
      });

      res.json({
        enrollmentId: enrollment.id,
        isEnrolled: enrollment.isEnrolled,
        termId: term.id,
        termLabel,
      });
    } catch (error) {
      console.error('Enrollment decision error:', error);
      res.status(500).json({ error: 'Failed to update enrollment.' });
    }
  }
);

// POST /api/v1/terms/:id/enrollments/carry-over - Copy last semester's approved
// students into this term as PENDING_ID_VALIDATION. This gives SAS a queue to
// validate without approving anyone or creating requirements prematurely.
termsRouter.post(
  '/:id/enrollments/carry-over',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = String(req.params.id);
      const term = await prisma.academicTerm.findUnique({ where: { id: termId } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found.' });
        return;
      }

      // Carry over last semester = the immediately preceding semester in the
      // same academic year. If that term has no approved students, fall through to
      // the nearest earlier calendar term (across years) so a fresh academic year
      // still rolls over the previous year's roster.
      const previousTerm = await prisma.academicTerm.findFirst({
        where: {
          // Preferred: same academic year, immediately preceding term.
          // Exclude the target term itself and any term with an equal start date.
          OR: [
            { academicYear: term.academicYear, id: { not: term.id } },
            { academicYear: { lt: term.academicYear } },
          ],
          startDate: { lt: term.startDate },
          enrollments: {
            some: {
              isEnrolled: true,
              approvalStatus: EnrollmentApprovalStatus.APPROVED,
              student: { isActive: true, role: UserRole.STUDENT },
            },
          },
        },
        orderBy: [{ academicYear: 'desc' }, { startDate: 'desc' }],
      });
      if (!previousTerm) {
        res.status(400).json({ error: 'No earlier academic term with approved students was found.' });
        return;
      }

      const previousTermLabel = `${previousTerm.academicYear} ${previousTerm.term}`;
      const termLabel = `${term.academicYear} ${term.term}`;
      const now = new Date();

      const result = await prisma.$transaction(async (tx) => {
        const priorRecords = await tx.enrollmentRecord.findMany({
          where: {
            termId: previousTerm.id,
            isEnrolled: true,
            approvalStatus: EnrollmentApprovalStatus.APPROVED,
            student: { isActive: true, role: UserRole.STUDENT },
          },
          select: {
            studentId: true,
            course: true,
            yearLevel: true,
            section: true,
          },
        });

        const currentRecords = priorRecords.length === 0
          ? []
          : await tx.enrollmentRecord.findMany({
              where: {
                termId: term.id,
                studentId: { in: priorRecords.map((row) => row.studentId) },
              },
              select: { studentId: true },
            });
        const alreadyRecorded = new Set(currentRecords.map((row) => row.studentId));

        const rows = priorRecords
          .filter((row) => row.course && !alreadyRecorded.has(row.studentId))
          .map((row) => ({
            studentId: row.studentId,
            termId: term.id,
            course: row.course,
            yearLevel: row.yearLevel || '1st Year',
            section: row.section || 'A',
            isEnrolled: false,
            approvalStatus: EnrollmentApprovalStatus.PENDING_ID_VALIDATION,
            statusReason: 'Carried over from the previous semester. Physical ID validation is required.',
            source: 'SEMESTER_CARRY_OVER',
            decidedById: req.user?.userId ?? null,
            decidedAt: now,
          }));

        const created = rows.length > 0
          ? await tx.enrollmentRecord.createMany({ data: rows, skipDuplicates: true })
          : { count: 0 };

        return {
          createdCount: created.count,
          skippedExistingCount: priorRecords.filter((row) => alreadyRecorded.has(row.studentId)).length,
          skippedNoCourseCount: priorRecords.filter(
            (row) => !row.course && !alreadyRecorded.has(row.studentId)
          ).length,
        };
      }, { timeout: 30_000 });

      if (result.createdCount > 0) {
        await prisma.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'SEMESTER_CARRY_OVER',
            targetEntity: 'EnrollmentRecord',
            payloadDelta: {
              termId: term.id,
              term: termLabel,
              previousTermId: previousTerm.id,
              previousTerm: previousTermLabel,
              createdCount: result.createdCount,
              skippedExistingCount: result.skippedExistingCount,
              skippedNoCourseCount: result.skippedNoCourseCount,
            },
          },
        });
      }

      res.json({
        termId: term.id,
        termLabel,
        previousTermId: previousTerm.id,
        previousTermLabel,
        ...result,
      });
    } catch (error) {
      console.error('Semester carry-over error:', error);
      res.status(500).json({ error: 'Failed to carry over students from the previous semester.' });
    }
  }
);

// GET /api/v1/terms/:id/enrollments/pending-id - Students awaiting semester ID validation
termsRouter.get(
  '/:id/enrollments/pending-id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = String(req.params.id);
      const term = await prisma.academicTerm.findUnique({ where: { id: termId } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found.' });
        return;
      }

      const rows = await prisma.enrollmentRecord.findMany({
        where: {
          termId: term.id,
          approvalStatus: EnrollmentApprovalStatus.PENDING_ID_VALIDATION,
          student: { role: UserRole.STUDENT },
        },
        select: {
          id: true,
          studentId: true,
          course: true,
          yearLevel: true,
          section: true,
          statusReason: true,
          createdAt: true,
          student: {
            select: {
              loginId: true,
              profile: {
                select: { schoolId: true, firstName: true, lastName: true, campus: true },
              },
            },
          },
        },
        orderBy: [
          { student: { profile: { lastName: 'asc' } } },
          { student: { profile: { firstName: 'asc' } } },
          { createdAt: 'asc' },
        ],
      });

      res.json({
        termId: term.id,
        termLabel: `${term.academicYear} ${term.term}`,
        count: rows.length,
        students: rows.map((row) => ({
          enrollmentId: row.id,
          studentId: row.studentId,
          schoolId: row.student.profile?.schoolId || row.student.loginId,
          name: `${row.student.profile?.firstName || ''} ${row.student.profile?.lastName || ''}`.trim(),
          campus: row.student.profile?.campus || null,
          course: row.course,
          yearLevel: row.yearLevel,
          section: row.section,
          reason: row.statusReason,
          createdAt: row.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Pending semester ID validation fetch error:', error);
      res.status(500).json({ error: 'Failed to retrieve pending semester ID validations.' });
    }
  }
);

// POST /api/v1/terms/:id/enrollments/validate-id - Bulk semester ID validation
termsRouter.post(
  '/:id/enrollments/validate-id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = String(req.params.id);
      const rawIds = (req.body as { studentIds?: unknown }).studentIds;
      if (!Array.isArray(rawIds) || rawIds.length === 0) {
        res.status(400).json({ error: 'studentIds must be a non-empty array.' });
        return;
      }
      if (rawIds.length > 100) {
        res.status(400).json({ error: 'Validate at most 100 students at a time.' });
        return;
      }
      const studentIds = Array.from(new Set(rawIds.map(String).filter(Boolean)));
      if (studentIds.length === 0) {
        res.status(400).json({ error: 'No valid student IDs were provided.' });
        return;
      }

      const term = await prisma.academicTerm.findUnique({ where: { id: termId } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found.' });
        return;
      }

      const termLabel = `${term.academicYear} ${term.term}`;
      const now = new Date();
      const approvedStudentIds: string[] = [];
      const alreadyApprovedIds: string[] = [];
      const missingIds: string[] = [];
      const skippedIds: string[] = [];

      await prisma.$transaction(async (tx) => {
        const enrollments = await tx.enrollmentRecord.findMany({
          where: { termId: term.id, studentId: { in: studentIds } },
          select: { id: true, studentId: true, course: true, approvalStatus: true },
        });
        const byStudent = new Map(enrollments.map((row) => [row.studentId, row]));

        for (const studentId of studentIds) {
          const enrollment = byStudent.get(studentId);
          if (!enrollment) {
            missingIds.push(studentId);
            continue;
          }
          if (enrollment.approvalStatus === EnrollmentApprovalStatus.APPROVED) {
            alreadyApprovedIds.push(studentId);
            continue;
          }
          if (enrollment.approvalStatus !== EnrollmentApprovalStatus.PENDING_ID_VALIDATION) {
            skippedIds.push(studentId);
            continue;
          }

          await tx.enrollmentRecord.update({
            where: { id: enrollment.id },
            data: {
              isEnrolled: true,
              approvalStatus: EnrollmentApprovalStatus.APPROVED,
              statusReason: null,
              source: 'ID_VALIDATION',
              decidedById: req.user?.userId ?? null,
              decidedAt: now,
              idValidatedAt: now,
              idValidatedById: req.user?.userId ?? null,
            },
          });
          await RuleEngineService.syncStudentRequirements(
            studentId,
            enrollment.course,
            term.id,
            tx
          );
          await RuleEngineService.syncDefaultOrgMemberships(studentId, enrollment.course, term.id, tx);
          approvedStudentIds.push(studentId);
        }
      }, { timeout: 60_000 });

      if (approvedStudentIds.length > 0) {
        await prisma.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'SEMESTER_ID_BULK_VALIDATED',
            targetEntity: 'EnrollmentRecord',
            payloadDelta: {
              termId: term.id,
              term: termLabel,
              approvedCount: approvedStudentIds.length,
              studentIds: approvedStudentIds,
              validatedBy: req.user?.loginId || 'SAS Admin',
            },
          },
        });

        await createNotifications(
          approvedStudentIds.map((studentId) => ({
            userId: studentId,
            type: NotificationType.ACCOUNT,
            title: 'Semester ID Validated',
            message: `Your physical student ID was validated for ${termLabel}. You are now approved for this semester and your clearance requirements are ready.`,
            link: '/student',
          }))
        );
      }

      res.json({
        termId: term.id,
        termLabel,
        approvedCount: approvedStudentIds.length,
        alreadyApprovedCount: alreadyApprovedIds.length,
        missingCount: missingIds.length,
        skippedCount: skippedIds.length,
        approvedStudentIds,
        alreadyApprovedIds,
        missingIds,
        skippedIds,
      });
    } catch (error) {
      console.error('Bulk semester ID validation error:', error);
      res.status(500).json({ error: 'Failed to validate the selected student IDs.' });
    }
  }
);

// POST /api/v1/terms/:id/enrollments/:studentId/validate-id
// SAS physically validates the student's ID for this term. This is the
// semester approval step; it is separate from one-time account activation.
termsRouter.post(
  '/:id/enrollments/:studentId/validate-id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = String(req.params.id);
      const studentId = String(req.params.studentId);

      const [term, student, enrollment] = await Promise.all([
        prisma.academicTerm.findUnique({ where: { id: termId } }),
        prisma.user.findFirst({
          where: { id: studentId, role: UserRole.STUDENT },
          include: { profile: true },
        }),
        prisma.enrollmentRecord.findUnique({
          where: { studentId_termId: { studentId, termId } },
        }),
      ]);

      if (!term) {
        res.status(404).json({ error: 'Academic term not found.' });
        return;
      }
      if (!student) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }
      if (!enrollment) {
        res.status(404).json({
          error: 'This student has no enrollment record for the selected semester. Import or late-enroll the student first.',
        });
        return;
      }

      const termLabel = `${term.academicYear} ${term.term}`;
      if (enrollment.approvalStatus === EnrollmentApprovalStatus.APPROVED) {
        res.json({
          alreadyApproved: true,
          enrollmentId: enrollment.id,
          approvalStatus: enrollment.approvalStatus,
          isEnrolled: enrollment.isEnrolled,
          idValidatedAt: enrollment.idValidatedAt,
          termId: term.id,
          termLabel,
        });
        return;
      }

      const now = new Date();
      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.enrollmentRecord.update({
          where: { id: enrollment.id },
          data: {
            isEnrolled: true,
            approvalStatus: EnrollmentApprovalStatus.APPROVED,
            statusReason: null,
            source: 'ID_VALIDATION',
            decidedById: req.user?.userId ?? null,
            decidedAt: now,
            idValidatedAt: now,
            idValidatedById: req.user?.userId ?? null,
          },
        });

        await RuleEngineService.syncStudentRequirements(
          student.id,
          enrollment.course,
          term.id,
          tx
        );
        await RuleEngineService.syncDefaultOrgMemberships(
          student.id,
          enrollment.course,
          term.id,
          tx
        );

        return saved;
      }, { timeout: 30_000 });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'SEMESTER_ID_VALIDATED',
          targetEntity: 'EnrollmentRecord',
          targetId: updated.id,
          payloadDelta: {
            studentId: student.id,
            schoolId: student.profile?.schoolId || student.loginId,
            studentName: `${student.profile?.firstName || ''} ${student.profile?.lastName || ''}`.trim(),
            termId: term.id,
            term: termLabel,
            validatedBy: req.user?.loginId || 'SAS Admin',
          },
        },
      });

      await createNotification({
        userId: student.id,
        type: NotificationType.ACCOUNT,
        title: 'Semester ID Validated',
        message: `Your physical student ID was validated for ${termLabel}. You are now approved for this semester and your clearance requirements are ready.`,
        link: '/student',
      });

      res.json({
        enrollmentId: updated.id,
        approvalStatus: updated.approvalStatus,
        isEnrolled: updated.isEnrolled,
        idValidatedAt: updated.idValidatedAt,
        termId: term.id,
        termLabel,
      });
    } catch (error) {
      console.error('Semester ID validation error:', error);
      res.status(500).json({ error: 'Failed to validate the student ID for this semester.' });
    }
  }
);

// DELETE /api/v1/terms/:id - Delete an academic term
termsRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const term = await prisma.academicTerm.findUnique({ where: { id } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found' });
        return;
      }
      if (term.isActive) {
        res.status(400).json({ error: 'Cannot delete the currently active term. Activate a different term first.' });
        return;
      }

      await prisma.academicTerm.delete({ where: { id } });
      res.json({ message: `Term ${term.academicYear} ${term.term} deleted successfully` });
    } catch (error) {
      console.error('Delete term error:', error);
      res.status(500).json({ error: 'Failed to delete academic term' });
    }
  }
);
