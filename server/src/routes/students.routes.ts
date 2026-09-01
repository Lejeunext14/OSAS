import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware';
import { UserRole, ReqStatus, StudentStatus } from '@prisma/client';

export const studentsRouter = Router();

// GET /api/v1/students - List students with search, filters, pagination
studentsRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { search, course, year, section, status, campus } = req.query;

    const whereClause: any = {
      role: UserRole.STUDENT,
    };

    const profileWhere: any = {};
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

    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

    const students = await prisma.user.findMany({
      where: whereClause,
      include: {
        profile: true,
        requirements: {
          where: activeTerm ? { termId: activeTerm.id } : undefined,
          include: { requirement: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = students.map((st) => {
      const totalReqs = st.requirements.length;
      const clearedReqs = st.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
      const progress = totalReqs > 0 ? Math.round((clearedReqs / totalReqs) * 100) : 0;
      const overallStatus = totalReqs > 0 && clearedReqs === totalReqs ? 'Completed' : progress > 50 ? 'In Progress' : 'Needs Attention';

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
        status: st.profile?.status,
        progress,
        overallStatus,
        totalRequirements: totalReqs,
        clearedRequirements: clearedReqs,
        updatedAt: st.updatedAt,
      };
    });

    res.json(formatted);
  } catch (error) {
    console.error('Fetch students error:', error);
    res.status(500).json({ error: 'Failed to retrieve students' });
  }
});

// GET /api/v1/students/:id - Get full student dossier
studentsRouter.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

    const student = await prisma.user.findFirst({
      where: {
        OR: [{ id }, { loginId: id }],
        role: UserRole.STUDENT,
      },
      include: {
        profile: true,
        requirements: {
          where: activeTerm ? { termId: activeTerm.id } : undefined,
          include: { requirement: true, verifiedBy: { include: { profile: true } } },
          orderBy: { requirement: { orderIndex: 'asc' } },
        },
        memberships: {
          include: { organization: true },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found' });
      return;
    }

    const totalReqs = student.requirements.length;
    const clearedReqs = student.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;
    const progress = totalReqs > 0 ? Math.round((clearedReqs / totalReqs) * 100) : 0;

    res.json({
      id: student.id,
      loginId: student.loginId,
      studentId: student.profile?.schoolId,
      firstName: student.profile?.firstName,
      lastName: student.profile?.lastName,
      course: student.profile?.course,
      department: student.profile?.department,
      year: student.profile?.yearLevel,
      section: student.profile?.section,
      campus: student.profile?.campus,
      status: student.profile?.status,
      bio: student.profile?.bio,
      academicHistory: student.profile?.academicHistory,
      progress,
      overallStatus: totalReqs > 0 && clearedReqs === totalReqs ? 'CLEARED' : 'PENDING',
      requirements: student.requirements.map((r) => ({
        id: r.id,
        code: r.requirement.code,
        name: r.requirement.name,
        category: r.requirement.category,
        status: r.status,
        remarks: r.remarks,
        verifiedBy: r.verifiedBy?.profile?.firstName ? `${r.verifiedBy.profile.firstName} ${r.verifiedBy.profile.lastName || ''}`.trim() : null,
        verifiedAt: r.verifiedAt,
      })),
      organizations: student.memberships.map((m) => ({
        orgCode: m.organization.orgCode,
        orgName: m.organization.orgName,
        role: m.role,
      })),
    });
  } catch (error) {
    console.error('Fetch student detail error:', error);
    res.status(500).json({ error: 'Failed to retrieve student dossier' });
  }
});

// PATCH /api/v1/students/:id/requirements/:reqId - Toggle requirement verification
studentsRouter.patch(
  '/:id/requirements/:reqId',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const { id, reqId } = req.params;
      const { status, remarks } = req.body;

      const updated = await prisma.studentRequirement.update({
        where: { id: reqId },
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
