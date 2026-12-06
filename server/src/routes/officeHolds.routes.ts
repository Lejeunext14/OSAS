import { Router, Request, Response } from 'express';
import {
  NotificationType,
  OfficeHoldStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { createNotification } from '../services/notification.service.js';

export const officeHoldsRouter = Router();

const officeHoldInclude = {
  office: true,
  student: { include: { profile: true } },
  term: true,
  placedBy: { include: { profile: true } },
  resolvedBy: { include: { profile: true } },
} satisfies Prisma.OfficeHoldInclude;

type OfficeHoldWithRelations = Prisma.OfficeHoldGetPayload<{ include: typeof officeHoldInclude }>;

async function resolveOfficeActor(userId?: string) {
  if (!userId) return null;
  return prisma.officeStaff.findUnique({
    where: { userId },
    include: { office: true },
  });
}

function displayName(profile: { firstName: string | null; lastName: string | null } | null): string {
  return profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() : '';
}

function formatOfficeHold(hold: OfficeHoldWithRelations) {
  return {
    id: hold.id,
    officeId: hold.officeId,
    officeCode: hold.office.code,
    officeName: hold.office.name,
    studentId: hold.studentId,
    student: {
      id: hold.student.id,
      loginId: hold.student.loginId,
      schoolId: hold.student.profile?.schoolId || hold.student.loginId,
      name: displayName(hold.student.profile),
      course: hold.student.profile?.course ?? null,
      yearLevel: hold.student.profile?.yearLevel ?? null,
      section: hold.student.profile?.section ?? null,
    },
    termId: hold.termId,
    termLabel: hold.term ? `${hold.term.academicYear} ${hold.term.term.replace(/_/g, ' ')}` : null,
    status: hold.status,
    reason: hold.reason,
    notes: hold.notes,
    placedBy: hold.placedBy
      ? { id: hold.placedBy.id, name: displayName(hold.placedBy.profile) }
      : null,
    resolvedBy: hold.resolvedBy
      ? { id: hold.resolvedBy.id, name: displayName(hold.resolvedBy.profile) }
      : null,
    resolvedAt: hold.resolvedAt?.toISOString() ?? null,
    createdAt: hold.createdAt.toISOString(),
    updatedAt: hold.updatedAt.toISOString(),
  };
}

async function resolveStudent(identifier: string) {
  return prisma.user.findFirst({
    where: {
      role: UserRole.STUDENT,
      OR: [
        { id: identifier },
        { loginId: identifier },
        { profile: { schoolId: identifier } },
      ],
    },
    include: { profile: true },
  });
}

// GET /api/v1/office-holds/students/search - Minimal student lookup for offices.
officeHoldsRouter.get(
  '/students/search',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.OFFICE),
  async (req: Request, res: Response) => {
    try {
      const search = String(req.query.search || '').trim();
      if (search.length < 2) {
        res.json([]);
        return;
      }

      const students = await prisma.user.findMany({
        where: {
          role: UserRole.STUDENT,
          OR: [
            { loginId: { contains: search, mode: 'insensitive' } },
            { profile: { schoolId: { contains: search, mode: 'insensitive' } } },
            { profile: { firstName: { contains: search, mode: 'insensitive' } } },
            { profile: { lastName: { contains: search, mode: 'insensitive' } } },
          ],
        },
        include: { profile: true },
        orderBy: [{ profile: { lastName: 'asc' } }, { loginId: 'asc' }],
        take: 20,
      });

      res.json(
        students.map((student) => ({
          id: student.id,
          loginId: student.loginId,
          schoolId: student.profile?.schoolId || student.loginId,
          name: displayName(student.profile),
          course: student.profile?.course ?? null,
          yearLevel: student.profile?.yearLevel ?? null,
          section: student.profile?.section ?? null,
        }))
      );
    } catch (error) {
      console.error('Office student search error:', error);
      res.status(500).json({ error: 'Failed to search students' });
    }
  }
);

// GET /api/v1/office-holds/summary - Per-office active hold counts.
officeHoldsRouter.get(
  '/summary',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.OFFICE),
  async (req: Request, res: Response) => {
    try {
      const actor = req.user?.role === UserRole.OFFICE ? await resolveOfficeActor(req.user.userId) : null;
      if (req.user?.role === UserRole.OFFICE && !actor) {
        res.status(403).json({ error: 'Office focal account is not assigned to an office' });
        return;
      }

      const officeFilter = actor ? { id: actor.officeId } : {};
      const [offices, activeHolds] = await Promise.all([
        prisma.officeUnit.findMany({
          where: { ...officeFilter, isActive: true },
          orderBy: { name: 'asc' },
        }),
        prisma.officeHold.findMany({
          where: {
            status: OfficeHoldStatus.ACTIVE,
            ...(actor ? { officeId: actor.officeId } : {}),
          },
          select: { officeId: true, studentId: true },
        }),
      ]);

      const byOffice = new Map<string, { activeHolds: number; studentIds: Set<string> }>();
      for (const hold of activeHolds) {
        const bucket = byOffice.get(hold.officeId) ?? { activeHolds: 0, studentIds: new Set<string>() };
        bucket.activeHolds += 1;
        bucket.studentIds.add(hold.studentId);
        byOffice.set(hold.officeId, bucket);
      }

      const summary = offices.map((office) => ({
        id: office.id,
        code: office.code,
        name: office.name,
        activeHolds: byOffice.get(office.id)?.activeHolds ?? 0,
        studentsAffected: byOffice.get(office.id)?.studentIds.size ?? 0,
      }));

      res.json({
        offices: summary,
        totalActiveHolds: summary.reduce((total, office) => total + office.activeHolds, 0),
        totalStudentsAffected: new Set(activeHolds.map((hold) => hold.studentId)).size,
      });
    } catch (error) {
      console.error('Office hold summary error:', error);
      res.status(500).json({ error: 'Failed to compute office hold summary' });
    }
  }
);

// GET /api/v1/office-holds - Admin sees all holds; office sees only its own.
officeHoldsRouter.get(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.OFFICE),
  async (req: Request, res: Response) => {
    try {
      const actor = req.user?.role === UserRole.OFFICE ? await resolveOfficeActor(req.user.userId) : null;
      if (req.user?.role === UserRole.OFFICE && !actor) {
        res.status(403).json({ error: 'Office focal account is not assigned to an office' });
        return;
      }

      const statusQuery = String(req.query.status || 'ACTIVE').toUpperCase();
      const status =
        statusQuery === 'ALL'
          ? undefined
          : Object.values(OfficeHoldStatus).includes(statusQuery as OfficeHoldStatus)
            ? (statusQuery as OfficeHoldStatus)
            : OfficeHoldStatus.ACTIVE;
      const officeId = actor ? actor.officeId : String(req.query.officeId || '').trim() || undefined;
      const termId = String(req.query.termId || '').trim() || undefined;
      const studentId = String(req.query.studentId || '').trim() || undefined;
      const search = String(req.query.search || '').trim();

      const where: Prisma.OfficeHoldWhereInput = {
        ...(status && { status }),
        ...(officeId && { officeId }),
        ...(studentId && { studentId }),
      };
      const and: Prisma.OfficeHoldWhereInput[] = [];
      if (termId) and.push({ OR: [{ termId: null }, { termId }] });
      if (search) {
        and.push({
          OR: [
            { reason: { contains: search, mode: 'insensitive' } },
            { office: { name: { contains: search, mode: 'insensitive' } } },
            { student: { loginId: { contains: search, mode: 'insensitive' } } },
            { student: { profile: { schoolId: { contains: search, mode: 'insensitive' } } } },
            { student: { profile: { firstName: { contains: search, mode: 'insensitive' } } } },
            { student: { profile: { lastName: { contains: search, mode: 'insensitive' } } } },
          ],
        });
      }
      if (and.length > 0) where.AND = and;

      const holds = await prisma.officeHold.findMany({
        where,
        include: officeHoldInclude,
        orderBy: { createdAt: 'desc' },
        take: 500,
      });

      res.json(holds.map(formatOfficeHold));
    } catch (error) {
      console.error('Fetch office holds error:', error);
      res.status(500).json({ error: 'Failed to fetch office holds' });
    }
  }
);

// POST /api/v1/office-holds - Place an active hold on a student.
officeHoldsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.OFFICE),
  async (req: Request, res: Response) => {
    try {
      const { studentId, officeId, termId, reason, notes } = req.body;
      const identifier = String(studentId || '').trim();
      if (!identifier) {
        res.status(400).json({ error: 'studentId is required' });
        return;
      }
      if (!reason || !String(reason).trim()) {
        res.status(400).json({ error: 'A hold reason is required' });
        return;
      }

      const actor = req.user?.role === UserRole.OFFICE ? await resolveOfficeActor(req.user.userId) : null;
      if (req.user?.role === UserRole.OFFICE && !actor) {
        res.status(403).json({ error: 'Office focal account is not assigned to an office' });
        return;
      }
      const resolvedOfficeId = actor ? actor.officeId : String(officeId || '').trim();
      if (!resolvedOfficeId) {
        res.status(400).json({ error: 'officeId is required' });
        return;
      }

      const office = await prisma.officeUnit.findUnique({ where: { id: resolvedOfficeId } });
      if (!office || !office.isActive) {
        res.status(400).json({ error: 'Office unit is not active or does not exist' });
        return;
      }

      const student = await resolveStudent(identifier);
      if (!student) {
        res.status(404).json({ error: 'Student record not found' });
        return;
      }

      let resolvedTermId: string | null = null;
      if (termId) {
        const term = await prisma.academicTerm.findUnique({ where: { id: String(termId) } });
        if (!term) {
          res.status(400).json({ error: 'Academic term not found' });
          return;
        }
        resolvedTermId = term.id;
      }

      const duplicate = await prisma.officeHold.findFirst({
        where: {
          officeId: office.id,
          studentId: student.id,
          status: OfficeHoldStatus.ACTIVE,
          termId: resolvedTermId,
        },
      });
      if (duplicate) {
        res.status(409).json({ error: 'This office already has an active hold for this student and term' });
        return;
      }

      const hold = await prisma.officeHold.create({
        data: {
          officeId: office.id,
          studentId: student.id,
          termId: resolvedTermId,
          reason: String(reason).trim(),
          notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
          placedById: req.user?.userId,
        },
        include: officeHoldInclude,
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'OFFICE_HOLD_CREATE',
          targetEntity: 'OfficeHold',
          targetId: hold.id,
          payloadDelta: {
            officeId: office.id,
            officeCode: office.code,
            studentId: student.id,
            termId: resolvedTermId,
            reason: hold.reason,
          },
        },
      });

      await createNotification({
        userId: student.id,
        type: NotificationType.CLEARANCE,
        title: 'Office Hold Placed',
        message: `${office.name} placed a hold on your clearance: ${hold.reason}`,
        link: '/student',
      });

      res.status(201).json(formatOfficeHold(hold));
    } catch (error) {
      console.error('Create office hold error:', error);
      res.status(500).json({ error: 'Failed to create office hold' });
    }
  }
);

// PATCH /api/v1/office-holds/:id - Resolve, waive, or update a hold.
officeHoldsRouter.patch(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.OFFICE),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { status, reason, notes } = req.body;
      const actor = req.user?.role === UserRole.OFFICE ? await resolveOfficeActor(req.user.userId) : null;
      if (req.user?.role === UserRole.OFFICE && !actor) {
        res.status(403).json({ error: 'Office focal account is not assigned to an office' });
        return;
      }

      const existing = await prisma.officeHold.findUnique({
        where: { id },
        include: officeHoldInclude,
      });
      if (!existing) {
        res.status(404).json({ error: 'Office hold not found' });
        return;
      }
      if (actor && existing.officeId !== actor.officeId) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      if (status !== undefined && !Object.values(OfficeHoldStatus).includes(status as OfficeHoldStatus)) {
        res.status(400).json({ error: 'Invalid office hold status' });
        return;
      }

      const nextStatus = (status as OfficeHoldStatus | undefined) ?? existing.status;
      const isResolving = nextStatus === OfficeHoldStatus.RESOLVED || nextStatus === OfficeHoldStatus.WAIVED;
      const isReactivating = nextStatus === OfficeHoldStatus.ACTIVE;

      const hold = await prisma.officeHold.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(reason !== undefined && { reason: String(reason).trim() }),
          ...(notes !== undefined && {
            notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
          }),
          ...(isResolving && {
            resolvedById: req.user?.userId,
            resolvedAt: new Date(),
          }),
          ...(isReactivating && {
            resolvedById: null,
            resolvedAt: null,
          }),
        },
        include: officeHoldInclude,
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: isResolving ? 'OFFICE_HOLD_RESOLVE' : 'OFFICE_HOLD_UPDATE',
          targetEntity: 'OfficeHold',
          targetId: hold.id,
          payloadDelta: {
            officeId: hold.officeId,
            studentId: hold.studentId,
            previousStatus: existing.status,
            status: hold.status,
            reason: hold.reason,
          },
        },
      });

      if (isResolving && existing.status === OfficeHoldStatus.ACTIVE) {
        await createNotification({
          userId: hold.studentId,
          type: NotificationType.CLEARANCE,
          title: 'Office Hold Resolved',
          message: `${hold.office.name} marked your hold as ${hold.status.toLowerCase()}: ${hold.reason}`,
          link: '/student',
        });
      }

      res.json(formatOfficeHold(hold));
    } catch (error) {
      console.error('Update office hold error:', error);
      res.status(500).json({ error: 'Failed to update office hold' });
    }
  }
);
