import { Router, Request, Response } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ReqStatus, StudentStatus, Prisma } from '@prisma/client';
import { RuleEngineService, KNOWN_COURSES } from '../services/ruleEngine.service.js';
import { resolveOrganizationRequirementDef, backfillOrgRequirementAssignments } from '../services/orgClearance.service.js';
import { buildClearanceSlipPdf } from '../services/clearanceSlip.service.js';
import { storeRequirementDocument, downloadRequirementDocument } from '../services/documentStorage.service.js';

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
     const { search, course, year, section, status, campus, goodMoralStatus, disciplinaryStanding, orgAffiliation, enrollmentType } = req.query;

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
     if (req.user?.role === UserRole.ORGANIZATION) {
       const actorOrg = await prisma.organization.findFirst({ where: { userId: req.user.userId } });
       if (actorOrg?.targetCourse) {
         profileWhere.course = actorOrg.targetCourse;
         whereClause.profile = profileWhere;
       }
     }

     const { termId: requestedTermId } = req.query;
     let targetTerm = null;
     if (requestedTermId && String(requestedTermId) !== 'all') {
       targetTerm = await prisma.academicTerm.findUnique({ where: { id: String(requestedTermId) } });
     }
     if (!targetTerm) {
       targetTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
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
           include: { org: true },
           orderBy: { incidentDate: 'desc' },
         },
         enrollments: {
           where: targetTerm ? { termId: targetTerm.id } : undefined,
         },
       },
       orderBy: { createdAt: 'desc' },
     });

     // Apply post-fetch filters for computed fields
     let filteredStudents = students;
     
     // Good Moral Status filter
     if (goodMoralStatus && goodMoralStatus !== 'All') {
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

     // Disciplinary Standing filter
     if (disciplinaryStanding && disciplinaryStanding !== 'All') {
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
         if (!enrollment) return enrollmentType === 'Not Enrolled';
         return enrollment.enrollmentType === enrollmentType;
       });
     }

     // Process students to add computed fields for frontend
     const processedStudents = await Promise.all(
       filteredStudents.map(async (st) => {
         const totalReqs = st.requirements.length;
         const clearedReqs = st.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
         const progress = totalReqs > 0 ? Math.round((clearedReqs / totalReqs) * 100) : 0;
         const isFullyCleared = totalReqs > 0 && clearedReqs === totalReqs;
         const overallStatus = isFullyCleared ? 'CLEARED' : progress < 40 ? 'NEEDS_ATTENTION' : 'IN_PROGRESS';
         const statusNote = isFullyCleared
           ? 'All requirements completed — For signing of clearance'
           : `${clearedReqs} of ${totalReqs} requirements cleared (${totalReqs - clearedReqs} remaining)`;
         
         // Compute good moral status
         const goodMoralEval = await RuleEngineService.evaluateGoodMoralEligibility(st.id);
         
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
         const orgAffiliationValue = st.memberships.length > 0 ? st.memberships[0].organization.orgCode : 'None';
         
         // Compute enrollment type
         const enrollmentTypeValue = st.enrollments[0]?.enrollmentType || 'Not Enrolled';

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
           progress,
           overallStatus,
           statusNote,
           isFullyCleared,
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
           goodMoralStatus: goodMoralEval.status,
           disciplinaryStanding: disciplinaryStandingValue,
           orgAffiliation: orgAffiliationValue,
           enrollmentType: enrollmentTypeValue,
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
          // Org users only see their own org's violations; admin sees all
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

    // Status-scoped requirements (e.g. the yearbook claim for GRADUATED students)
    if (targetTerm && student.profile?.status) {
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

    const totalReqs = student.requirements.length;
    const clearedReqs = student.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
    const progress = totalReqs > 0 ? Math.round((clearedReqs / totalReqs) * 100) : 0;
    const isFullyCleared = totalReqs > 0 && clearedReqs === totalReqs;
    const statusNote = isFullyCleared
      ? 'All requirements completed — For signing of clearance'
      : `${clearedReqs} of ${totalReqs} requirements cleared (${totalReqs - clearedReqs} remaining)`;
    const overallStatus = isFullyCleared ? 'CLEARED' : progress < 40 ? 'NEEDS_ATTENTION' : 'IN_PROGRESS';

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
      bio: student.profile?.bio,
      academicHistory: student.profile?.academicHistory,
      progress,
      overallStatus,
      statusNote,
      isFullyCleared,
      requirements: student.requirements.map((r) => ({
        id: r.id,
        code: r.requirement.code,
        name: r.requirement.name,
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

    const totalReqs = student.requirements.length;
    const clearedReqs = student.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
    const progress = totalReqs > 0 ? Math.round((clearedReqs / totalReqs) * 100) : 0;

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
      progress,
      overallStatus: totalReqs > 0 && clearedReqs === totalReqs ? 'CLEARED' : 'IN PROGRESS',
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

// PATCH /api/v1/students/:id/requirements/:reqId - Toggle requirement verification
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

      // Organization accounts may verify their own clearance requirement or any
      // requirement the organization itself added (requirement.orgId === org.id).
      if (req.user?.role === UserRole.ORGANIZATION) {
        const org = await prisma.organization.findUnique({ where: { userId: req.user?.userId } });
        const def = org ? await resolveOrganizationRequirementDef(org) : null;
        const ownsRequirement = !!org && existing.requirement.orgId === org.id;
        if (!org || (!ownsRequirement && (!def || existing.requirementId !== def.id))) {
          res.status(403).json({ error: 'Organization can only verify its own requirements' });
          return;
        }
      }

      const updated = await prisma.studentRequirement.update({
        where: { id: existing.id },
        data: {
          status: (status as ReqStatus) || ReqStatus.CLEARED,
          remarks,
          verifiedById: req.user?.userId,
          verifiedAt: status === ReqStatus.CLEARED ? new Date() : null,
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
        campus,
        bio,
        password,
      } = req.body;

      if (!schoolId || !firstName || !lastName || !course) {
        res.status(400).json({ error: 'Student number, first name, last name, and academic program are required' });
        return;
      }

      if (!RuleEngineService.isKnownCourse(course)) {
        res.status(400).json({ error: `Invalid course '${course}'. Known courses: ${KNOWN_COURSES.join(', ')}` });
        return;
      }

      const existingUser = await prisma.user.findUnique({
        where: { loginId: schoolId },
      });

      if (existingUser) {
        res.status(409).json({ error: `Student with number ${schoolId} already exists` });
        return;
      }

      const user = await prisma.user.create({
        data: {
          loginId: schoolId,
          passwordHash: password || 'password123',
          role: UserRole.STUDENT,
          profile: {
            create: {
              schoolId,
              firstName,
              lastName,
              course,
              department: department || 'General Academic',
              yearLevel: yearLevel || '1st Year',
              section: section || 'A',
              campus: campus || 'San Jose',
              bio,
              status: StudentStatus.ACTIVE,
              academicHistory: [
                {
                  academicYear: '2025-2026',
                  semester: '1st Semester',
                  yearLevel: yearLevel || '1st Year',
                  section: section || 'A',
                  department: department || 'General Academic',
                },
              ],
            },
          },
        },
        include: { profile: true },
      });

      // Synchronize required requirements and default org memberships for active term
      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      if (activeTerm) {
        await RuleEngineService.syncStudentRequirements(user.id, course, activeTerm.id);
        await RuleEngineService.syncDefaultOrgMemberships(user.id, course, activeTerm.id);
      }

      // Append Audit Log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STUDENT_MANUAL_ENROLLMENT',
          targetEntity: 'User',
          targetId: user.id,
          payloadDelta: { schoolId, course, enrolledBy: req.user?.loginId },
        },
      });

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
        campus,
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

      if (course !== undefined && course !== current.profile.course && !RuleEngineService.isKnownCourse(course)) {
        res.status(400).json({ error: `Invalid course '${course}'. Known courses: ${KNOWN_COURSES.join(', ')}` });
        return;
      }

      if (password !== undefined && password !== null && String(password).length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters' });
        return;
      }

      // Email is the password-reset channel, so it must be a valid, unique address.
      let nextEmail: string | null | undefined;
      if (email !== undefined) {
        const normalizedEmail = String(email ?? '').trim().toLowerCase();
        if (!normalizedEmail) {
          nextEmail = null;
        } else {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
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
          campus: campus !== undefined ? campus : current.profile.campus,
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
          data: { passwordHash: String(password) },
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

      await prisma.user.update({
        where: { id: student.id },
        data: { isActive: true },
      });

      if (student.profile) {
        await prisma.profile.update({
          where: { id: student.profile.id },
          data: { status: StudentStatus.ACTIVE },
        });
      }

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
