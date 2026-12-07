import { Router, Request, Response } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { isValidEmailAddress, sanitizeEmail } from '../lib/email.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ReqStatus, StudentStatus, NotificationType, Prisma, EnrollmentApprovalStatus } from '@prisma/client';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { getActiveProgramCodes, isActiveProgramCode } from '../services/academicConfig.service.js';
import { backfillOrgRequirementAssignments, resolveOrganizationRequirementDef } from '../services/orgClearance.service.js';
import { requirementAppliesToStudent } from '../services/requirementApplicability.service.js';
import { resolveTermRoster } from '../services/termRoster.service.js';
import { buildClearanceSlipPdf } from '../services/clearanceSlip.service.js';
import { storeRequirementDocument, downloadRequirementDocument } from '../services/documentStorage.service.js';
import { createNotification, createNotifications, notifyRoles } from '../services/notification.service.js';

export const studentsRouter = Router();

const MAX_DOC_SIZE = 15 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOC_SIZE },
});

const handleUploadError: (
  err: unknown,
  req: Request,
  res: Response,
  _next: unknown
) => void = (err, _req, res, // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next) => {
  if (err instanceof multer.MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 15MB limit' : `Upload failed: ${err.code}` });
    return;
  }
  res.status(400).json({ error: 'Invalid file upload' });
};

// GET /api/v1/students - List students with search, filters, pagination
studentsRouter.get(
   '/',
   authenticateToken,
   requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
   async (req: Request, res: Response) => {
   try {
     const { search, course, year, section, status, campus, goodMoralStatus, disciplinaryStanding, orgAffiliation, enrollmentType, enrollmentStatus } = req.query;

     const whereClause: Prisma.UserWhereInput = {
       role: UserRole.STUDENT,
     };

     const profileWhere: Prisma.ProfileWhereInput = {};
     if (course) profileWhere.course = String(course);
     if (year) profileWhere.yearLevel = String(year);
     if (section) profileWhere.section = String(section);
     if (campus) profileWhere.campus = String(campus);
     if (status) profileWhere.status = String(status) as StudentStatus;

     if (search) {
       const searchStr = String(search);
       profileWhere.OR = [
         { firstName: { contains: searchStr, mode: 'insensitive' } },
         { lastName: { contains: searchStr, mode: 'insensitive' } },
         { schoolId: { contains: searchStr, mode: 'insensitive' } },
       ];
     }

     if (Object.keys(profileWhere).length > 0) {
       whereClause.profile = profileWhere;
     }

     // Organizations are scoped to the course they handle (PADC → BSIT, YMO → BEEd, …).
     // SSG has no target course and therefore keeps seeing every student.
     const actorOrg =
       req.user?.role === UserRole.ORGANIZATION
         ? await prisma.organization.findFirst({ where: { userId: req.user.userId } })
         : null;
     if (actorOrg?.targetCourse) {
       profileWhere.course = actorOrg.targetCourse;
       whereClause.profile = profileWhere;
     }
     // Organization accounts see only the violation records their own org
     // filed. Campus-wide derived status (Good Moral, disciplinary standing)
     // aggregates every org's records, so it stays ADMIN-only.
     const isAdmin = req.user?.role === UserRole.ADMIN;
     const canSeeDerivedViolationStatus = isAdmin;

     const { termId: requestedTermId } = req.query;
     let targetTerm = null;
     if (requestedTermId && String(requestedTermId) !== 'all') {
       targetTerm = await prisma.academicTerm.findUnique({ where: { id: String(requestedTermId) } });
     }    if (!targetTerm) {
      targetTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    }

    // An explicitly requested term scopes the official student list itself, not
    // just the requirement rows attached to each student. Admin management can
    // opt into seeing not-enrolled and no-record students so they remain
    // reachable for correction. That opt-in still has to respect the term:
    // alumni with no record for the selected term must not leak into the list.
    const includeNotEnrolled = String(req.query.includeNotEnrolled) === 'true';
    if (requestedTermId && String(requestedTermId) !== 'all' && targetTerm) {
      const roster = await resolveTermRoster(targetTerm.id);
      if (includeNotEnrolled) {
        whereClause.AND = [
          {
            OR: [
              { id: { in: roster.studentIds } },
              { profile: { status: { not: StudentStatus.GRADUATED } } },
            ],
          },
        ];
      } else {
        whereClause.id = { in: roster.studentIds };
      }
    }

    const students = await prisma.user.findMany({
       where: whereClause,
       include: {
         profile: true,
         requirements: {
           where: targetTerm ? { termId: targetTerm.id } : undefined,
           include: { requirement: true },
         },
         memberships: {
           include: { organization: true },
         },
         violations: {
           where: actorOrg ? { orgId: actorOrg.id } : undefined,
           include: { org: true },
           orderBy: { incidentDate: 'desc' },
         },
         enrollments: {
           where: targetTerm ? { termId: targetTerm.id } : undefined,
         },
       },
       orderBy: { createdAt: 'desc' },
     });

     // Records linked through the student self-registration claim flow are
     // marked by the STUDENT_ACCOUNT_CLAIMED audit entry written at claim time.
     const claimedAccountIds = new Set(
       (
         await prisma.auditLog.findMany({
           where: {
             action: 'STUDENT_ACCOUNT_CLAIMED',
             targetEntity: 'User',
             targetId: { in: students.map((st) => st.id) },
           },
           select: { targetId: true },
           distinct: ['targetId'],
         })
       ).flatMap((log) => (log.targetId ? [log.targetId] : []))
     );

     // Apply post-fetch filters for computed fields
     let filteredStudents = students;
     
     // Good Moral Status filter (hidden from orgs without violation access)
     if (goodMoralStatus && goodMoralStatus !== 'All' && canSeeDerivedViolationStatus) {
       const evaluations = await Promise.all(
         filteredStudents.map(st => RuleEngineService.evaluateGoodMoralEligibility(st.id))
       );
       const allowedIds = new Set(
         filteredStudents
           .filter((_, i) => evaluations[i].status === goodMoralStatus)
           .map(st => st.id)
       );
       filteredStudents = filteredStudents.filter(st => allowedIds.has(st.id));
     }

     // Disciplinary Standing filter (hidden from orgs without violation access)
     if (disciplinaryStanding && disciplinaryStanding !== 'All' && canSeeDerivedViolationStatus) {
       filteredStudents = filteredStudents.filter(st => {
         const activeViolations = st.violations.filter(v => 
           v.status === 'UNDER_INVESTIGATION' || v.status === 'ACTIVE_RECORD'
         );
         const hasViolations = st.violations.length > 0;
         
         if (disciplinaryStanding === 'Clean Record') return !hasViolations;
         if (disciplinaryStanding === 'With Past Record') return hasViolations && activeViolations.length === 0;
         if (disciplinaryStanding === 'Active Sanction') return activeViolations.length > 0;
         return true;
       });
     }

     // Organization Affiliation filter
     if (orgAffiliation && orgAffiliation !== 'All') {
       if (orgAffiliation === 'None') {
         filteredStudents = filteredStudents.filter(st => st.memberships.length === 0);
       } else {
         filteredStudents = filteredStudents.filter(st => 
           st.memberships.some(m => m.organization.orgCode === orgAffiliation)
         );
       }
     }

     // Enrollment Type filter
     if (enrollmentType && enrollmentType !== 'All') {
       filteredStudents = filteredStudents.filter(st => {
         const enrollment = st.enrollments[0];
         if (!enrollment || !enrollment.isEnrolled) return enrollmentType === 'Not Enrolled';
         return enrollment.enrollmentType === enrollmentType;
       });
     }

     // Enrollment decision filter (separate from the academic enrollment type).
     if (enrollmentStatus && enrollmentStatus !== 'All') {
       filteredStudents = filteredStudents.filter(st => {
         const enrollment = st.enrollments[0];
         if (enrollmentStatus === 'Enrolled') return enrollment?.isEnrolled === true;
         if (enrollmentStatus === 'Pending ID Validation') {
           return enrollment?.approvalStatus === EnrollmentApprovalStatus.PENDING_ID_VALIDATION;
         }
         if (enrollmentStatus === 'Not Enrolled') {
           return enrollment?.isEnrolled === false && enrollment?.approvalStatus !== EnrollmentApprovalStatus.PENDING_ID_VALIDATION;
         }
         if (enrollmentStatus === 'No Record') return !enrollment;
         return true;
       });
     }

     // Count active conduct cases globally for clearance. Violation details stay
     // scoped by actor, but a campus-wide clearance cannot ignore another org's
     // unresolved case.
     const [activeViolationCounts, activeOfficeHoldMap] = await Promise.all([
       RuleEngineService.countActiveViolations(filteredStudents.map((st) => st.id)),
       RuleEngineService.getActiveOfficeHolds(
         filteredStudents.map((st) => st.id),
         targetTerm?.id
       ),
     ]);

     // Process students to add computed fields for frontend
     const processedStudents = await Promise.all(
       filteredStudents.map(async (st) => {
         const blockingViolationCount = activeViolationCounts.get(st.id) ?? 0;
         const officeHolds = activeOfficeHoldMap.get(st.id) ?? [];
         const visibleOfficeHolds = isAdmin ? officeHolds : [];
         // Single source of truth for clearance math (SAS-approved CLEARED rows only).
         const {
           totalRequirements: totalReqs,
           clearedRequirements: clearedReqs,
           progressPercentage: progress,
           overallStatus,
           statusNote,
           isFullyCleared,
           recommendedForSigning,
         } = RuleEngineService.summarizeClearance(
           st.requirements,
           blockingViolationCount,
           officeHolds.length,
           visibleOfficeHolds
         );
         
         // Compute good moral status only when the actor may see violations.
         const goodMoralEval = canSeeDerivedViolationStatus
           ? await RuleEngineService.evaluateGoodMoralEligibility(st.id)
           : null;
         
         // Compute disciplinary standing
         const activeViolations = st.violations.filter(v => 
           v.status === 'UNDER_INVESTIGATION' || v.status === 'ACTIVE_RECORD'
         );
         const hasViolations = st.violations.length > 0;
         let disciplinaryStandingValue = 'Clean Record';
         if (hasViolations) {
           if (activeViolations.length === 0) {
             disciplinaryStandingValue = 'With Past Record';
           } else {
             disciplinaryStandingValue = 'Active Sanction';
           }
         }
         
         // Compute org affiliation
         const orgAffiliationValue = st.memberships.length > 0 ? st.memberships[0].organization.orgCode : 'None';           // Compute enrollment type. An explicit isEnrolled=false decision
           // takes precedence over the stored enrollment category.
           const enrollmentRecord = st.enrollments[0];
           const enrollmentTypeValue = enrollmentRecord
             ? (enrollmentRecord.approvalStatus === 'APPROVED'
               ? enrollmentRecord.enrollmentType
               : enrollmentRecord.approvalStatus === 'PENDING_ID_VALIDATION'
                 ? 'Pending ID Validation'
                 : 'Not Enrolled')
             : 'Not Enrolled';

           return {
           id: st.id,
           loginId: st.loginId,
           studentId: st.profile?.schoolId || st.loginId,
           name: `${st.profile?.firstName || ''} ${st.profile?.lastName || ''}`.trim(),
           course: st.profile?.course,
           department: st.profile?.department,
           year: st.profile?.yearLevel,
           section: st.profile?.section,
           campus: st.profile?.campus,
           status: !st.isActive ? 'Pending' : (st.profile?.status || 'Active'),
           isActive: st.isActive,
           hasBoundEmail: Boolean(st.profile?.email),
           // A record still using the shared default password has no real
           // online account yet: the student must claim it via self-registration.
           accountNeedsClaim: Boolean(
             st.profile && !st.profile.email && st.mustChangePassword
           ),
           accountClaimed: claimedAccountIds.has(st.id),
           progress,
           overallStatus,
           statusNote,
           isFullyCleared,
           recommendedForSigning,
           blockingViolationCount,
           blockingOfficeHoldCount: officeHolds.length,
           blockingOfficeHolds: visibleOfficeHolds,
           totalRequirements: totalReqs,
           clearedRequirements: clearedReqs,
           updatedAt: st.updatedAt,
           requirements: st.requirements.map((r) => ({
             id: r.id,
             code: r.requirement.code,
             name: r.requirement.name,
             category: r.requirement.category,
             status: r.status,
             remarks: r.remarks,
             verifiedAt: r.verifiedAt ? r.verifiedAt.toISOString() : null,
           })),
           // Add computed fields for the frontend filters
           goodMoralStatus: goodMoralEval?.status,
           disciplinaryStanding: canSeeDerivedViolationStatus ? disciplinaryStandingValue : undefined,
           orgAffiliation: orgAffiliationValue,
           enrollmentType: enrollmentTypeValue,
           isEnrolled: targetTerm ? enrollmentRecord?.approvalStatus === 'APPROVED' : null,
           enrollmentStatus: targetTerm
             ? enrollmentRecord
               ? (enrollmentRecord.approvalStatus === 'APPROVED'
                 ? 'ENROLLED'
                 : enrollmentRecord.approvalStatus === 'PENDING_ID_VALIDATION'
                   ? 'PENDING_ID_VALIDATION'
                   : 'NOT_ENROLLED')
               : 'NO_RECORD'
             : null,
           approvalStatus: enrollmentRecord?.approvalStatus ?? null,
           idValidatedAt: enrollmentRecord?.idValidatedAt?.toISOString() ?? null,
           enrollmentReason: enrollmentRecord?.statusReason ?? null,
           memberships: st.memberships.map(m => ({
             orgCode: m.organization.orgCode,
             orgName: m.organization.orgName,
             role: m.role,
             status: m.status,
           })),
         };
       })
     );

     res.json(processedStudents);
   } catch (error) {
     console.error('Fetch students error:', error);
     res.status(500).json({ error: 'Failed to retrieve students' });
   }
 });

// GET /api/v1/students/:id - Get full student record
studentsRouter.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { termId: requestedTermId } = req.query;
    let targetTerm = null;
    if (requestedTermId && String(requestedTermId) !== 'all') {
      targetTerm = await prisma.academicTerm.findUnique({ where: { id: String(requestedTermId) } });
    }
    if (!targetTerm) {
      targetTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    }

    // Office focal accounts manage holds through the dedicated office API; they
    // do not receive the full student record surface.
    if (req.user?.role === UserRole.OFFICE) {
      res.status(403).json({ error: 'Use the Office Portal to manage student holds' });
      return;
    }

    // Resolve acting org so we can scope violations (null for Admin / Student actors)
    const actorOrg =
      req.user?.role === UserRole.ORGANIZATION
        ? await prisma.organization.findFirst({ where: { userId: req.user.userId } })
        : null;

    // Self-heal assignments so a member's profile always shows the requirements
    // this organization added, even if its Requirements page was never opened.
    if (actorOrg && targetTerm) {
      try {
        await backfillOrgRequirementAssignments(actorOrg, targetTerm.id);
      } catch (error) {
        console.error('Org requirement backfill skipped:', error);
      }
    }

    const student = await prisma.user.findFirst({
      where: {
        OR: [{ id }, { loginId: id }],
        role: UserRole.STUDENT,
      },
      include: {
        profile: true,
        requirements: {
          where: targetTerm ? { termId: targetTerm.id } : undefined,
          include: { requirement: true, verifiedBy: { include: { profile: true } } },
          orderBy: { requirement: { orderIndex: 'asc' } },
        },
        memberships: {
          include: { organization: true },
        },
        violations: {
          // Orgs see only their own filed violations; admin sees all.
          where: actorOrg ? { orgId: actorOrg.id } : undefined,
          include: { org: true },
          orderBy: { incidentDate: 'desc' },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found' });
      return;
    }

    // Students may only view their own record; admin/org may view any.
    if (req.user?.role === UserRole.STUDENT && student.id !== req.user?.userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    // Course-scoped organizations may only open students of their own course
    // (or students who are members of the organization).
    if (
      actorOrg?.targetCourse &&
      student.profile?.course !== actorOrg.targetCourse &&
      !student.memberships.some((m) => m.orgId === actorOrg.id)
    ) {
      res.status(403).json({ error: "This student is outside your organization's course" });
      return;
    }

    const enrollmentRecord = targetTerm
      ? await prisma.enrollmentRecord.findUnique({
          where: { studentId_termId: { studentId: student.id, termId: targetTerm.id } },
        })
      : null;
    const isEnrolledForTerm = targetTerm
      ? enrollmentRecord?.approvalStatus === EnrollmentApprovalStatus.APPROVED
      : true;

    // Status-scoped requirements (e.g. the yearbook claim for GRADUATED students)
    if (isEnrolledForTerm && targetTerm && student.profile?.status) {
      try {
        const created = await RuleEngineService.syncStatusRequirements(
          student.id,
          student.profile.status,
          targetTerm.id
        );
        if (created > 0) {
          student.requirements = await prisma.studentRequirement.findMany({
            where: { studentId: student.id, termId: targetTerm.id },
            include: { requirement: true, verifiedBy: { include: { profile: true } } },
            orderBy: { requirement: { orderIndex: 'asc' } },
          });
        }
      } catch (error) {
        console.error('Status requirement sync skipped:', error);
      }
    }

    // A student may not view or submit clearance for a term they are not
    // enrolled in. Admins and organizations still see the full record.
    const visibleRequirements =
      req.user?.role === UserRole.STUDENT && !isEnrolledForTerm ? [] : student.requirements;
    const canSeeOfficeHolds =
      req.user?.role === UserRole.ADMIN || req.user?.role === UserRole.STUDENT;

    // Violations are not term-scoped; an unresolved case blocks clearance for
    // whichever term is being reviewed. Office holds use the same term rule as
    // requirements: an untagged hold applies to every term.
    const [activeViolationCounts, activeOfficeHoldMap, officeHoldHistory] = await Promise.all([
      RuleEngineService.countActiveViolations([student.id]),
      RuleEngineService.getActiveOfficeHolds([student.id], targetTerm?.id),
      canSeeOfficeHolds
        ? prisma.officeHold.findMany({
            where: { studentId: student.id },
            include: {
              office: true,
              term: true,
              placedBy: { include: { profile: true } },
              resolvedBy: { include: { profile: true } },
            },
            orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
            take: 100,
          })
        : Promise.resolve([]),
    ]);
    const blockingViolationCount = activeViolationCounts.get(student.id) ?? 0;
    const officeHolds = activeOfficeHoldMap.get(student.id) ?? [];

    const {
      totalRequirements,
      clearedRequirements,
      progressPercentage: progress,
      overallStatus,
      statusNote,
      isFullyCleared,
      recommendedForSigning,
    } = RuleEngineService.summarizeClearance(
      visibleRequirements,
      blockingViolationCount,
      officeHolds.length,
      canSeeOfficeHolds ? officeHolds : []
    );

    const accountClaimed = Boolean(
      await prisma.auditLog.findFirst({
        where: {
          action: 'STUDENT_ACCOUNT_CLAIMED',
          targetEntity: 'User',
          targetId: student.id,
        },
        select: { id: true },
      })
    );

    res.json({
      id: student.id,
      loginId: student.loginId,
      studentId: student.profile?.schoolId,
      createdAt: student.createdAt.toISOString(),
      firstName: student.profile?.firstName,
      lastName: student.profile?.lastName,
      email: student.profile?.email ?? null,
      course: student.profile?.course,
      department: student.profile?.department,
      year: student.profile?.yearLevel,
      section: student.profile?.section,
      campus: student.profile?.campus,
      status: !student.isActive ? 'Pending' : (student.profile?.status || 'Active'),
      isActive: student.isActive,
      hasBoundEmail: Boolean(student.profile?.email),
      accountNeedsClaim: Boolean(
        student.profile && !student.profile.email && student.mustChangePassword
      ),
      accountClaimed,
      bio: student.profile?.bio,
      academicHistory: student.profile?.academicHistory,
      progress,
      overallStatus,
      statusNote,
      isFullyCleared,
      recommendedForSigning,
      blockingViolationCount,
      blockingOfficeHoldCount: officeHolds.length,
      blockingOfficeHolds: canSeeOfficeHolds ? officeHolds : [],
      officeHolds: officeHoldHistory.map((hold) => ({
        id: hold.id,
        officeId: hold.officeId,
        officeCode: hold.office.code,
        officeName: hold.office.name,
        status: hold.status,
        reason: hold.reason,
        notes: hold.notes,
        termId: hold.termId,
        termLabel: hold.term ? `${hold.term.academicYear} ${hold.term.term.replace(/_/g, ' ')}` : null,
        placedBy: hold.placedBy
          ? `${hold.placedBy.profile?.firstName || ''} ${hold.placedBy.profile?.lastName || ''}`.trim()
          : null,
        resolvedBy: hold.resolvedBy
          ? `${hold.resolvedBy.profile?.firstName || ''} ${hold.resolvedBy.profile?.lastName || ''}`.trim()
          : null,
        resolvedAt: hold.resolvedAt?.toISOString() ?? null,
        createdAt: hold.createdAt.toISOString(),
      })),
      totalRequirements,
      clearedRequirements,
      enrollment: targetTerm
        ? {
            termId: targetTerm.id,
            isEnrolled: isEnrolledForTerm,
            enrollmentType: enrollmentRecord?.enrollmentType ?? null,
            approvalStatus: enrollmentRecord?.approvalStatus ?? null,
            statusReason: enrollmentRecord?.statusReason ?? null,
            source: enrollmentRecord?.source ?? null,
            decidedAt: enrollmentRecord?.decidedAt?.toISOString() ?? null,
            idValidatedAt: enrollmentRecord?.idValidatedAt?.toISOString() ?? null,
          }
        : null,
      requirements: visibleRequirements.map((r) => ({
        id: r.id,
        code: r.requirement.code,
        name: r.requirement.name,
        description: r.requirement.description ?? null,
        category: r.requirement.category,
        status: r.status,
        remarks: r.remarks,
        verifiedBy: r.verifiedBy?.profile?.firstName ? `${r.verifiedBy.profile.firstName} ${r.verifiedBy.profile.lastName || ''}`.trim() : null,
        verifiedAt: r.verifiedAt,
        fileName: r.fileName ?? null,
        proofDocumentUrl: r.proofDocumentUrl ?? null,
      })),
      organizations: student.memberships.map((m) => ({
        orgCode: m.organization.orgCode,
        orgName: m.organization.orgName,
        role: m.role,
      })),
      violations: student.violations.map((v) => ({
        id: v.id,
        caseNumber: v.caseNumber,
        offenseTitle: v.offenseTitle,
        description: v.description,
        severity: v.severity,
        status: v.status,
        incidentDate: v.incidentDate.toISOString(),
        sanctionDetails: v.sanctionDetails,
        resolutionNotes: v.resolutionNotes,
        isResolved: v.isResolved,
        resolvedAt: v.resolvedAt ? v.resolvedAt.toISOString() : null,
        orgId: v.orgId,
        orgCode: v.org?.orgCode ?? null,
        orgName: v.org?.orgName ?? null,
      })),
      goodMoralEvaluation: await RuleEngineService.evaluateGoodMoralEligibility(student.id),
    });
  } catch (error) {
    console.error('Fetch student detail error:', error);
    res.status(500).json({ error: 'Failed to retrieve student record' });
  }
});

// GET /api/v1/students/:id/good-moral - Dedicated Good Moral Certificate eligibility pre-check
studentsRouter.get('/:id/good-moral', authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const student = await prisma.user.findFirst({
      where: {
        OR: [{ id }, { loginId: id }],
        role: UserRole.STUDENT,
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found' });
      return;
    }

    if (req.user?.role === UserRole.STUDENT && student.id !== req.user?.userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const evaluation = await RuleEngineService.evaluateGoodMoralEligibility(student.id);
    res.json(evaluation);
  } catch (error) {
    console.error('Good moral evaluation error:', error);
    res.status(500).json({ error: 'Failed to evaluate good moral eligibility' });
  }
});

// GET /api/v1/students/:id/attendance - Get event attendance log for a specific student
studentsRouter.get('/:id/attendance', authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const student = await prisma.user.findFirst({
      where: {
        OR: [{ id }, { loginId: id }],
        role: UserRole.STUDENT,
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found' });
      return;
    }

    if (req.user?.role === UserRole.STUDENT && student.id !== req.user?.userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const attendances = await prisma.eventAttendance.findMany({
      where: { studentId: student.id },
      include: {
        event: {
          include: { organization: true },
        },
      },
      orderBy: { checkInTime: 'desc' },
    });

    const formatted = attendances.map((a) => ({
      id: a.id,
      status: a.status,
      checkInTime: a.checkInTime.toISOString(),
      remarks: a.remarks,
      event: {
        id: a.event.id,
        title: a.event.title,
        date: a.event.date.toISOString(),
        time: a.event.time,
        location: a.event.location,
        type: a.event.type,
        organization: a.event.organization?.orgName || 'Institutional',
      },
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Fetch student attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch student attendance records' });
  }
});

// GET /api/v1/students/:id/clearance-slip - Download the students clearance slip as a PDF
studentsRouter.get('/:id/clearance-slip', authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { termId: requestedTermId } = req.query;
    let targetTerm = null;
    if (requestedTermId && String(requestedTermId) !== 'all') {
      targetTerm = await prisma.academicTerm.findUnique({ where: { id: String(requestedTermId) } });
    }
    if (!targetTerm) {
      targetTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    }

    const student = await prisma.user.findFirst({
      where: {
        OR: [{ id }, { loginId: id }],
        role: UserRole.STUDENT,
      },
      include: {
        profile: true,
        requirements: {
          where: targetTerm ? { termId: targetTerm.id } : undefined,
          include: { requirement: true },
          orderBy: { requirement: { orderIndex: 'asc' } },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found' });
      return;
    }

    // Students may only fetch their own slip; admin/org may fetch any.
    if (req.user?.role === UserRole.STUDENT && student.id !== req.user?.userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const [activeViolationCounts, activeOfficeHoldMap] = await Promise.all([
      RuleEngineService.countActiveViolations([student.id]),
      RuleEngineService.getActiveOfficeHolds([student.id], targetTerm?.id),
    ]);
    const officeHolds = activeOfficeHoldMap.get(student.id) ?? [];
    const slipClearance = RuleEngineService.summarizeClearance(
      student.requirements,
      activeViolationCounts.get(student.id) ?? 0,
      officeHolds.length,
      officeHolds
    );

    const buffer = await buildClearanceSlipPdf({
      schoolId: student.profile?.schoolId || student.loginId,
      name: `${student.profile?.firstName || ''} ${student.profile?.lastName || ''}`.trim(),
      course: student.profile?.course ?? null,
      department: student.profile?.department ?? null,
      year: student.profile?.yearLevel ?? null,
      section: student.profile?.section ?? null,
      campus: student.profile?.campus ?? null,
      status: student.profile?.status ?? null,
      activeTerm: targetTerm ? `${targetTerm.academicYear} ${targetTerm.term}` : '—',
      progress: slipClearance.progressPercentage,
      overallStatus: slipClearance.isFullyCleared ? 'CLEARED' : 'IN PROGRESS',
      requirements: student.requirements.map((r) => ({
        name: r.requirement.name,
        category: r.requirement.category,
        status: r.status,
        verifiedAt: r.verifiedAt,
        remarks: r.remarks,
      })),
    });

    const schoolId = student.profile?.schoolId || student.loginId;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="clearance-slip-${schoolId}.pdf"`);
    res.end(buffer);
  } catch (error) {
    console.error('Clearance slip error:', error);
    res.status(500).json({ error: 'Failed to generate clearance slip' });
  }
});

// PATCH /api/v1/students/:id/requirements/:reqId - Requirement-level verification.
// Organizations may verify their own requirements (instructor directive), but the
// final clearance state remains derived automatically — there is no clearance toggle.
studentsRouter.patch(
  '/:id/requirements/:reqId',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const reqId = String(req.params.reqId);
      const { status, remarks } = req.body;

      const student = await prisma.user.findFirst({
        where: { OR: [{ id }, { loginId: id }], role: UserRole.STUDENT },
        include: {
          profile: { select: { course: true, status: true } },
          memberships: { where: { status: 'ACTIVE' }, select: { orgId: true } },
        },
      });
      if (!student) {
        res.status(404).json({ error: 'Student record not found' });
        return;
      }

      const existing = await prisma.studentRequirement.findUnique({
        where: { id: reqId },
        include: { requirement: true },
      });
      if (!existing || existing.studentId !== student.id) {
        res.status(404).json({ error: 'Requirement not found for this student' });
        return;
      }

      // Organizations may only verify requirements they own, and only for
      // students the requirement actually applies to.
      if (req.user?.role === UserRole.ORGANIZATION) {
        const org = await prisma.organization.findFirst({ where: { userId: req.user.userId } });
        if (!org) {
          res.status(403).json({ error: 'Organization account not found' });
          return;
        }
        const orgDef = await resolveOrganizationRequirementDef(org);
        const ownsRequirement = existing.requirement.orgId === org.id;
        if (!ownsRequirement && (!orgDef || existing.requirementId !== orgDef.id)) {
          res.status(403).json({ error: 'Organization can only verify its own requirements' });
          return;
        }
        const applies = requirementAppliesToStudent(
          { ...existing.requirement, orgCode: org.orgCode },
          {
            course: student.profile?.course ?? null,
            status: student.profile?.status ?? null,
            activeOrgIds: new Set(student.memberships.map((m) => m.orgId)),
          }
        );
        if (!applies) {
          res.status(403).json({ error: 'This requirement does not apply to the selected student' });
          return;
        }
      }

      const nextStatus = (status as ReqStatus) || ReqStatus.CLEARED;
      if (!Object.values(ReqStatus).includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid requirement status' });
        return;
      }

      const updated = await prisma.studentRequirement.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          remarks,
          verifiedById: req.user?.userId,
          verifiedAt: nextStatus === ReqStatus.CLEARED ? new Date() : null,
        },
        include: { requirement: true },
      });

      // Append Audit Log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'REQUIREMENT_STATUS_UPDATE',
          targetEntity: 'StudentRequirement',
          targetId: reqId,
          payloadDelta: { studentId: id, requirementCode: updated.requirement.code, newStatus: updated.status },
        },
      });

      if (updated.status !== existing.status) {
        const requirementName = updated.requirement.name || updated.requirement.code;
        const statusCopy: Record<string, string> = {
          [ReqStatus.CLEARED]: `Your requirement "${requirementName}" has been cleared.`,
          [ReqStatus.FLAGGED]: `Your requirement "${requirementName}" was flagged. ${remarks ? `Remarks: ${remarks}` : 'Please review it.'}`,
          [ReqStatus.DEFICIENT]: `Your requirement "${requirementName}" was marked deficient. ${remarks ? `Remarks: ${remarks}` : 'Please submit the required documents.'}`,
          [ReqStatus.SUBMITTED]: `Your requirement "${requirementName}" is now being reviewed.`,
        };
        await createNotification({
          userId: student.id,
          type: NotificationType.REQUIREMENT,
          title: updated.status === ReqStatus.CLEARED ? 'Requirement Cleared' : 'Requirement Update',
          message: statusCopy[updated.status] || `The status of "${requirementName}" changed to ${updated.status}.`,
          link: '/student',
        });
      }

      res.json(updated);
    } catch (error) {
      console.error('Update requirement error:', error);
      res.status(500).json({ error: 'Failed to update requirement status' });
    }
  }
);

// POST /api/v1/students - Manual Student Enrollment (Admin only)
studentsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const {
        schoolId,
        firstName,
        lastName,
        course,
        department,
        yearLevel,
        section,
        bio,
        password,
      } = req.body;

      if (!schoolId || !firstName || !lastName || !course) {
        res.status(400).json({ error: 'Student number, first name, last name, and academic program are required' });
        return;
      }

      if (!(await isActiveProgramCode(course))) {
        const knownPrograms = await getActiveProgramCodes();
        res.status(400).json({ error: `Invalid course '${course}'. Known courses: ${knownPrograms.join(', ')}` });
        return;
      }

      const existingUser = await prisma.user.findUnique({
        where: { loginId: schoolId },
      });

      if (existingUser) {
        res.status(409).json({ error: `Student with number ${schoolId} already exists` });
        return;
      }

      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      const semesterLabel = activeTerm
        ? activeTerm.term === 'FIRST_SEMESTER'
          ? '1st Semester'
          : activeTerm.term === 'SECOND_SEMESTER'
            ? '2nd Semester'
            : 'Summer'
        : '1st Semester';
      const resolvedDepartment = department || 'General Academic';
      const resolvedYearLevel = yearLevel || '1st Year';
      const resolvedSection = section || 'A';

      // Create the account, term enrollment, requirements, memberships, and
      // audit entry together. Manual enrollment must produce an official
      // EnrollmentRecord for the active term, not just requirement rows.
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            loginId: schoolId,
            passwordHash: hashPassword(password || 'password123'),
            mustChangePassword: !password,
            role: UserRole.STUDENT,
            profile: {
              create: {
                schoolId,
                firstName,
                lastName,
                course,
                department: resolvedDepartment,
                yearLevel: resolvedYearLevel,
                section: resolvedSection,
                campus: 'Mamburao',
                bio,
                status: StudentStatus.ACTIVE,
                academicHistory: [
                  {
                    academicYear: activeTerm?.academicYear || '2025-2026',
                    semester: semesterLabel,
                    yearLevel: resolvedYearLevel,
                    section: resolvedSection,
                    department: resolvedDepartment,
                    course,
                  },
                ],
              },
            },
          },
          include: { profile: true },
        });

        if (activeTerm) {
          await tx.enrollmentRecord.create({
            data: {
              studentId: created.id,
              termId: activeTerm.id,
              course,
              yearLevel: resolvedYearLevel,
              section: resolvedSection,
              isEnrolled: false,
              approvalStatus: EnrollmentApprovalStatus.PENDING_ID_VALIDATION,
              statusReason: 'Pending physical ID validation at the SAS office.',
              source: 'MANUAL',
              decidedById: req.user?.userId ?? null,
              decidedAt: new Date(),
            },
          });
          // Requirements and default org memberships are created only after
          // SAS validates the student's physical ID for the term.
        }

        await tx.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'STUDENT_MANUAL_ENROLLMENT',
            targetEntity: 'User',
            targetId: created.id,
            payloadDelta: {
              schoolId,
              course,
              termId: activeTerm?.id ?? null,
              enrolledBy: req.user?.loginId,
            },
          },
        });

        return created;
      }, { timeout: 30_000 });

      if (activeTerm) {
        await createNotification({
          userId: user.id,
          type: NotificationType.ACCOUNT,
          title: 'Semester ID Validation Required',
          message: `Visit the SAS office to validate your physical student ID for ${activeTerm.academicYear} ${activeTerm.term}. Your clearance requirements will be available after validation.`,
          link: '/student',
        });
      }

      res.status(201).json(user);
    } catch (error) {
      console.error('Manual student enrollment error:', error);
      res.status(500).json({ error: 'Failed to enroll student' });
    }
  }
);

// DELETE /api/v1/students/:id - Delete a student record (Admin only)
studentsRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const student = await prisma.user.findFirst({
        where: { OR: [{ id }, { loginId: id }], role: UserRole.STUDENT },
        include: { profile: true },
      });

      if (!student) {
        res.status(404).json({ error: 'Student record not found' });
        return;
      }

      const schoolId = student.profile?.schoolId || student.loginId;

      await prisma.user.delete({ where: { id: student.id } });

      // Append Audit Log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STUDENT_DELETE',
          targetEntity: 'User',
          targetId: student.id,
          payloadDelta: { schoolId, deletedBy: req.user?.loginId },
        },
      });

      res.json({ message: `Student ${schoolId} deleted successfully` });
    } catch (error) {
      console.error('Delete student error:', error);
      res.status(500).json({ error: 'Failed to delete student record' });
    }
  }
);

// PUT /api/v1/students/:id - Update Student Profile & Re-sync Requirements
studentsRouter.put(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const {
        firstName,
        lastName,
        email,
        course,
        department,
        yearLevel,
        section,
        bio,
        status,
        password,
      } = req.body;

      const current = await prisma.user.findFirst({
        where: { OR: [{ id }, { loginId: id }] },
        include: { profile: true },
      });

      if (!current || !current.profile) {
        res.status(404).json({ error: 'Student record not found' });
        return;
      }

      if (course !== undefined && course !== current.profile.course && !(await isActiveProgramCode(course))) {
        const knownPrograms = await getActiveProgramCodes();
        res.status(400).json({ error: `Invalid course '${course}'. Known courses: ${knownPrograms.join(', ')}` });
        return;
      }

      if (password !== undefined && password !== null && String(password).length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters' });
        return;
      }

      // Email is the password-reset channel, so it must be a valid, unique address.
      let nextEmail: string | null | undefined;
      if (email !== undefined) {
        const normalizedEmail = sanitizeEmail(email);
        if (!normalizedEmail) {
          nextEmail = null;
        } else {
          if (!isValidEmailAddress(normalizedEmail)) {
            res.status(400).json({ error: 'Enter a valid email address' });
            return;
          }
          const emailOwner = await prisma.profile.findUnique({ where: { email: normalizedEmail } });
          if (emailOwner && emailOwner.id !== current.profile.id) {
            res.status(409).json({ error: 'That email is already linked to another account' });
            return;
          }
          nextEmail = normalizedEmail;
        }
      }

      // Check if course changed or year/section changed to add to academic history
      const currentHistory = (current.profile.academicHistory as Prisma.JsonArray) || [];
      const historySnapshot = {
        academicYear: '2025-2026',
        timestamp: new Date().toISOString(),
        yearLevel: yearLevel || current.profile.yearLevel,
        section: section || current.profile.section,
        department: department || current.profile.department,
        course: course || current.profile.course,
      };

      const updatedProfile = await prisma.profile.update({
        where: { id: current.profile.id },
        data: {
          firstName: firstName !== undefined ? firstName : current.profile.firstName,
          lastName: lastName !== undefined ? lastName : current.profile.lastName,
          email: nextEmail !== undefined ? nextEmail : current.profile.email,
          course: course !== undefined ? course : current.profile.course,
          department: department !== undefined ? department : current.profile.department,
          yearLevel: yearLevel !== undefined ? yearLevel : current.profile.yearLevel,
          section: section !== undefined ? section : current.profile.section,
          // Single-campus deployment: campus is not editable.
          campus: 'Mamburao',
          bio: bio !== undefined ? bio : current.profile.bio,
          status: status ? (status as StudentStatus) : current.profile.status,
          academicHistory: [...currentHistory, historySnapshot],
        },
      });

      // If course changed, re-sync requirement matrix and org memberships
      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      if (activeTerm && course && course !== current.profile.course) {
        await RuleEngineService.syncStudentRequirements(current.id, course, activeTerm.id);
        // Remove memberships tied to the old course before syncing the new course defaults
        if (current.profile.course) {
          await RuleEngineService.removeStaleOrgMemberships(current.id, current.profile.course, course);
        }
        await RuleEngineService.syncDefaultOrgMemberships(current.id, course, activeTerm.id);
      }

      // Keep status-scoped requirements (e.g. yearbook claim) in step with the new status
      if (activeTerm) {
        await RuleEngineService.syncStatusRequirements(current.id, updatedProfile.status, activeTerm.id);
      }

      if (password !== undefined && password !== null) {
        await prisma.user.update({
          where: { id: current.id },
          data: { passwordHash: hashPassword(String(password)), mustChangePassword: false },
        });
      }

      // Append Audit Log (never echo the password back into logs)
      const updatedFields = { ...req.body };
      delete updatedFields.password;
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STUDENT_PROFILE_UPDATE',
          targetEntity: 'Profile',
          targetId: current.profile.id,
          payloadDelta: { studentId: current.id, updatedFields },
        },
      });

      res.json(updatedProfile);
    } catch (error) {
      console.error('Update student profile error:', error);
      res.status(500).json({ error: 'Failed to update student profile' });
    }
  }
);

// POST /api/v1/students/requirements/bulk-verify - Bulk verify student requirements
studentsRouter.post(
  '/requirements/bulk-verify',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { requirementIds, status, remarks } = req.body;

      if (!Array.isArray(requirementIds) || requirementIds.length === 0) {
        res.status(400).json({ error: 'requirementIds array is required' });
        return;
      }

      const targetStatus = (status as ReqStatus) || ReqStatus.CLEARED;

      const targets = await prisma.studentRequirement.findMany({
        where: { id: { in: requirementIds } },
        include: { requirement: true },
      });

      const updateResult = await prisma.studentRequirement.updateMany({
        where: {
          id: { in: requirementIds },
        },
        data: {
          status: targetStatus,
          verifiedById: req.user?.userId,
          verifiedAt: targetStatus === ReqStatus.CLEARED ? new Date() : null,
          remarks: remarks || 'Bulk verified by SAS Admin',
        },
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'REQUIREMENTS_BULK_VERIFY',
          targetEntity: 'StudentRequirement',
          payloadDelta: { count: updateResult.count, status: targetStatus },
        },
      });

      const changed = targets.filter((t) => t.status !== targetStatus);
      if (changed.length > 0) {
        await createNotifications(
          changed.map((t) => ({
            userId: t.studentId,
            type: NotificationType.REQUIREMENT,
            title: targetStatus === ReqStatus.CLEARED ? 'Requirement Cleared' : 'Requirement Update',
            message: `Your requirement "${t.requirement.name || t.requirement.code}" was updated to ${targetStatus.toLowerCase()} by SAS. ${remarks ? `Remarks: ${remarks}` : ''}`.trim(),
            link: '/student',
          }))
        );
      }

      res.json({
        message: `Successfully verified ${updateResult.count} requirements`,
        count: updateResult.count,
        status: targetStatus,
      });
    } catch (error) {
      console.error('Bulk verify requirements error:', error);
      res.status(500).json({ error: 'Failed to bulk verify requirements' });
    }
  }
);

// POST /api/v1/students/bulk-status - Bulk update academic status (e.g. end-of-year graduation)
studentsRouter.post(
  '/bulk-status',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { studentIds, status } = req.body;
      const validStatuses = Object.values(StudentStatus) as string[];

      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        res.status(400).json({ error: 'studentIds array is required' });
        return;
      }
      if (!status || !validStatuses.includes(String(status))) {
        res.status(400).json({ error: 'status must be a valid StudentStatus value' });
        return;
      }
      const nextStatus = String(status) as StudentStatus;

      const students = await prisma.user.findMany({
        where: { id: { in: studentIds.map(String) }, role: UserRole.STUDENT },
        select: { id: true, profile: { select: { id: true } } },
      });
      if (students.length === 0) {
        res.status(404).json({ error: 'No matching students found' });
        return;
      }

      const profileIds = students.flatMap((st) => (st.profile ? [st.profile.id] : []));
      await prisma.profile.updateMany({
        where: { id: { in: profileIds } },
        data: { status: nextStatus },
      });

      // Keep status-scoped requirements in step (e.g. the yearbook claim for GRADUATED)
      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      const ids = students.map((st) => st.id);
      if (activeTerm) {
        const statusDefs = await prisma.requirementDefinition.findMany({
          where: { orgId: null, targetStatus: { not: null } },
          select: { id: true, targetStatus: true },
        });
        const applicableIds = statusDefs.filter((d) => d.targetStatus === nextStatus).map((d) => d.id);
        const staleIds = statusDefs.filter((d) => d.targetStatus !== nextStatus).map((d) => d.id);

        if (applicableIds.length > 0) {
          await prisma.studentRequirement.createMany({
            data: ids.flatMap((studentId) =>
              applicableIds.map((requirementId) => ({
                studentId,
                requirementId,
                termId: activeTerm.id,
                status: ReqStatus.PENDING,
              }))
            ),
            skipDuplicates: true,
          });
        }

        if (staleIds.length > 0) {
          await prisma.studentRequirement.deleteMany({
            where: {
              studentId: { in: ids },
              termId: activeTerm.id,
              requirementId: { in: staleIds },
              status: ReqStatus.PENDING,
            },
          });
        }
      }

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STUDENTS_BULK_STATUS_UPDATE',
          targetEntity: 'Profile',
          targetId: ids.join(','),
          payloadDelta: { studentIds: ids, status: nextStatus, updatedBy: req.user?.loginId },
        },
      });

      res.json({ updated: profileIds.length, status: nextStatus });
    } catch (error) {
      console.error('Bulk student status update error:', error);
      res.status(500).json({ error: 'Failed to update student statuses' });
    }
  }
);

// POST /api/v1/students/requirements/:reqId/document - Student submits a proof document for a requirement
studentsRouter.post(
  '/requirements/:reqId/document',
  authenticateToken,
  requireRoles(UserRole.STUDENT, UserRole.ADMIN),
  upload.single('file'),
  handleUploadError,
  async (req: Request, res: Response) => {
    try {
      const reqId = String(req.params.reqId);
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'A document file is required (multipart field "file")' });
        return;
      }

      const existing = await prisma.studentRequirement.findUnique({
        where: { id: reqId },
        include: { requirement: true },
      });
      if (!existing) {
        res.status(404).json({ error: 'Requirement not found' });
        return;
      }

      // Students may only attach a document to their own requirement.
      if (req.user?.role === UserRole.STUDENT && existing.studentId !== req.user.userId) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      // Clearance submissions belong to a specific term. Students who are not
      // officially enrolled for that term cannot submit proof for it.
      if (req.user?.role === UserRole.STUDENT) {
        const enrollment = await prisma.enrollmentRecord.findUnique({
          where: {
            studentId_termId: { studentId: existing.studentId, termId: existing.termId },
          },
          select: { isEnrolled: true },
        });
        if (!enrollment?.isEnrolled) {
          res.status(403).json({
            error: 'You are not enrolled for this semester. Contact SAS before submitting clearance requirements.',
          });
          return;
        }
      }

      const stored = await storeRequirementDocument(existing.studentId, file.originalname, file.buffer, file.mimetype);

      const updated = await prisma.studentRequirement.update({
        where: { id: existing.id },
        data: {
          proofDocumentUrl: stored.url,
          fileName: stored.fileName,
          status: existing.status === ReqStatus.PENDING ? ReqStatus.SUBMITTED : existing.status,
        },
        include: { requirement: true },
      });

      // Append Audit Log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'DOCUMENT_SUBMIT',
          targetEntity: 'StudentRequirement',
          targetId: existing.id,
          payloadDelta: { studentId: existing.studentId, requirementCode: updated.requirement.code, fileName: stored.fileName },
        },
      });

      // SAS staff review submitted proof documents.
      const submitter = await prisma.user.findUnique({
        where: { id: existing.studentId },
        include: { profile: true },
      });
      const submitterName = [submitter?.profile?.firstName, submitter?.profile?.lastName]
        .filter(Boolean)
        .join(' ') || submitter?.loginId || 'A student';
      await notifyRoles(
        [UserRole.ADMIN, UserRole.SUPERADMIN],
        {
          type: NotificationType.DOCUMENT,
          title: 'New Document Submitted',
          message: `${submitterName} submitted a proof document for "${updated.requirement.name || updated.requirement.code}".`,
          link: submitter ? `/admin/students/${submitter.id}` : '/admin/students',
        },
        { excludeUserId: req.user?.userId }
      );

      res.status(201).json({ id: updated.id, status: updated.status, fileName: stored.fileName, url: stored.url });
    } catch (error) {
      console.error('Document upload error:', error);
      res.status(500).json({ error: 'Failed to upload document' });
    }
  }
);

// GET /api/v1/students/requirements/:reqId/document - Download a submitted proof document
studentsRouter.get('/requirements/:reqId/document', authenticateToken, async (req: Request, res: Response) => {
  try {
    const reqId = String(req.params.reqId);
    const existing = await prisma.studentRequirement.findUnique({ where: { id: reqId } });
    if (!existing || !existing.proofDocumentUrl) {
      res.status(404).json({ error: 'Requirement document not found' });
      return;
    }

    if (req.user?.role === UserRole.STUDENT && existing.studentId !== req.user?.userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const bytes = await downloadRequirementDocument(existing.proofDocumentUrl);
    const filename = existing.fileName || existing.proofDocumentUrl.split('/').pop() || 'document';
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.end(bytes);
  } catch (error) {
    console.error('Document download error:', error);
    res.status(500).json({ error: 'Failed to download document' });
  }
});

// POST /api/v1/students/:id/verify-account - SAS Admin physically verifies student ID and activates account
studentsRouter.post(
  '/:id/verify-account',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const studentId = String(req.params.id);
      const student = await prisma.user.findUnique({
        where: { id: studentId },
        include: { profile: true },
      });

      if (!student || student.role !== UserRole.STUDENT) {
        res.status(404).json({ error: 'Student account not found.' });
        return;
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: student.id },
          data: { isActive: true },
        });

        if (student.profile) {
          await tx.profile.update({
            where: { id: student.profile.id },
            data: { status: StudentStatus.ACTIVE },
          });
        }

        // Bind an approved EnrollmentRecord for the active term upon physical ID verification
        const activeTerm = await tx.academicTerm.findFirst({ where: { isActive: true } });
        if (activeTerm) {
          const course = student.profile?.course || 'BSIT';
          const yearLevel = student.profile?.yearLevel || '1st Year';
          const section = student.profile?.section || 'A';
          const now = new Date();
          const existingEnrollment = await tx.enrollmentRecord.findUnique({
            where: { studentId_termId: { studentId: student.id, termId: activeTerm.id } },
          });

          if (!existingEnrollment) {
            await tx.enrollmentRecord.create({
              data: {
                studentId: student.id,
                termId: activeTerm.id,
                course,
                yearLevel,
                section,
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
          } else if (existingEnrollment.approvalStatus !== EnrollmentApprovalStatus.APPROVED || !existingEnrollment.isEnrolled) {
            await tx.enrollmentRecord.update({
              where: { id: existingEnrollment.id },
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
          }

          await RuleEngineService.syncStudentRequirements(student.id, course, activeTerm.id, tx);
          await RuleEngineService.syncDefaultOrgMemberships(student.id, course, activeTerm.id, tx);
        }
      }, { timeout: 30_000 });

      // Record in audit trail
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId || student.id,
          action: 'PHYSICAL_ID_VERIFIED',
          targetEntity: 'User',
          targetId: student.id,
          payloadDelta: {
            schoolId: student.profile?.schoolId || student.loginId,
            studentName: `${student.profile?.firstName || ''} ${student.profile?.lastName || ''}`.trim(),
            verifiedBy: req.user?.loginId || 'SAS Admin',
            note: 'Physical student ID verified. Account approved and activated.',
          },
        },
      });

      await createNotification({
        userId: student.id,
        type: NotificationType.ACCOUNT,
        title: 'Account Activated',
        message: 'Your student ID was verified by SAS. Your account is now active and you can access the portal.',
        link: '/student',
      });

      res.json({
        success: true,
        message: 'Student physical ID verified and account approved successfully.',
        status: 'Active',
        isActive: true,
      });
    } catch (error) {
      console.error('Student account verification error:', error);
      res.status(500).json({ error: 'Failed to verify and activate student account.' });
    }
  }
);
