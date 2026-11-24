import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, SemesterTerm, NotificationType } from '@prisma/client';
import { computeTermDates, generateFullYear } from '../services/termScheduler.service.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { createNotification } from '../services/notification.service.js';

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
      if (!course || !RuleEngineService.isKnownCourse(course)) {
        res.status(400).json({
          error: 'Set a valid academic program on the student profile before changing enrollment.',
        });
        return;
      }

      const enrollment = await prisma.$transaction(async (tx) => {
        const existing = await tx.enrollmentRecord.findUnique({
          where: { studentId_termId: { studentId: student.id, termId: term.id } },
        });

        const decision = {
          isEnrolled,
          statusReason: reason,
          source: isEnrolled ? 'LATE_ENROLLMENT' : 'ADMIN_EXCLUSION',
          decidedById: req.user?.userId ?? null,
          decidedAt: new Date(),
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
      });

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
