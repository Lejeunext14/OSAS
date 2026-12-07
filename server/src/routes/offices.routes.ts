import { Router, Request, Response } from 'express';
import { OfficeHoldStatus, UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { isValidEmailAddress, sanitizeEmail } from '../lib/email.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';

export const officesRouter = Router();

async function resolveOfficeActor(userId?: string) {
  if (!userId) return null;
  return prisma.officeStaff.findUnique({
    where: { userId },
    include: { office: true, user: { include: { profile: true } } },
  });
}

function formatOffice(office: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { holds: number; staff: number };
}) {
  return {
    id: office.id,
    code: office.code,
    name: office.name,
    description: office.description,
    isActive: office.isActive,
    staffCount: office._count?.staff ?? 0,
    activeHoldCount: office._count?.holds ?? 0,
    createdAt: office.createdAt.toISOString(),
    updatedAt: office.updatedAt.toISOString(),
  };
}

// GET /api/v1/offices - Office units and active-hold counts.
// Admin sees every office; an office focal account sees only its own office.
officesRouter.get(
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

      const offices = await prisma.officeUnit.findMany({
        where: actor ? { id: actor.officeId } : undefined,
        include: {
          _count: {
            select: {
              staff: true,
              holds: { where: { status: OfficeHoldStatus.ACTIVE } },
            },
          },
        },
        orderBy: { name: 'asc' },
      });

      res.json(offices.map(formatOffice));
    } catch (error) {
      console.error('Fetch offices error:', error);
      res.status(500).json({ error: 'Failed to fetch office units' });
    }
  }
);

// POST /api/v1/offices - Create an office unit (Admin only).
officesRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { code, name, description } = req.body;
      const normalizedCode = String(code || '').trim().toUpperCase();
      const normalizedName = String(name || '').trim();

      if (!normalizedCode || !normalizedName) {
        res.status(400).json({ error: 'Office code and name are required' });
        return;
      }
      if (!/^[A-Z0-9_]+$/.test(normalizedCode)) {
        res.status(400).json({ error: 'Office code may only contain letters, numbers, and underscores' });
        return;
      }

      const existing = await prisma.officeUnit.findUnique({ where: { code: normalizedCode } });
      if (existing) {
        res.status(409).json({ error: `Office code ${normalizedCode} already exists` });
        return;
      }

      const office = await prisma.officeUnit.create({
        data: {
          code: normalizedCode,
          name: normalizedName,
          description: typeof description === 'string' && description.trim() ? description.trim() : null,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'OFFICE_UNIT_CREATE',
          targetEntity: 'OfficeUnit',
          targetId: office.id,
          payloadDelta: { code: office.code, name: office.name },
        },
      });

      res.status(201).json(formatOffice(office));
    } catch (error) {
      console.error('Create office unit error:', error);
      res.status(500).json({ error: 'Failed to create office unit' });
    }
  }
);

// PATCH /api/v1/offices/:id - Update an office unit (Admin only).
officesRouter.patch(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { name, description, isActive } = req.body;

      const existing = await prisma.officeUnit.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Office unit not found' });
        return;
      }

      const office = await prisma.officeUnit.update({
        where: { id },
        data: {
          ...(name !== undefined && { name: String(name).trim() }),
          ...(description !== undefined && {
            description: typeof description === 'string' && description.trim() ? description.trim() : null,
          }),
          ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'OFFICE_UNIT_UPDATE',
          targetEntity: 'OfficeUnit',
          targetId: office.id,
          payloadDelta: { updatedFields: req.body },
        },
      });

      res.json(formatOffice(office));
    } catch (error) {
      console.error('Update office unit error:', error);
      res.status(500).json({ error: 'Failed to update office unit' });
    }
  }
);

// GET /api/v1/offices/:id/staff - Office focal accounts.
officesRouter.get(
  '/:id/staff',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.OFFICE),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const actor = req.user?.role === UserRole.OFFICE ? await resolveOfficeActor(req.user.userId) : null;
      if (req.user?.role === UserRole.OFFICE && (!actor || actor.officeId !== id)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const staff = await prisma.officeStaff.findMany({
        where: { officeId: id },
        include: { user: { include: { profile: true } } },
        orderBy: { createdAt: 'asc' },
      });

      res.json(
        staff.map((row) => ({
          id: row.id,
          userId: row.userId,
          officeId: row.officeId,
          role: row.role,
          loginId: row.user.loginId,
          isActive: row.user.isActive,
          firstName: row.user.profile?.firstName ?? null,
          lastName: row.user.profile?.lastName ?? null,
          email: row.user.profile?.email ?? null,
          department: row.user.profile?.department ?? null,
          createdAt: row.createdAt.toISOString(),
        }))
      );
    } catch (error) {
      console.error('Fetch office staff error:', error);
      res.status(500).json({ error: 'Failed to fetch office staff' });
    }
  }
);

// POST /api/v1/offices/:id/staff - Create an office focal account (Admin only).
officesRouter.post(
  '/:id/staff',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const officeId = String(req.params.id);
      const { loginId, password, firstName, lastName, email, role } = req.body;

      const office = await prisma.officeUnit.findUnique({ where: { id: officeId } });
      if (!office) {
        res.status(404).json({ error: 'Office unit not found' });
        return;
      }
      if (!loginId || !password || !firstName || !lastName) {
        res.status(400).json({ error: 'Login ID, password, first name, and last name are required' });
        return;
      }
      if (String(password).length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long' });
        return;
      }

      const normalizedEmail = sanitizeEmail(email) || null;
      if (normalizedEmail && !isValidEmailAddress(normalizedEmail)) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }

      const normalizedLoginId = String(loginId).trim().toUpperCase();
      const existing = await prisma.user.findUnique({ where: { loginId: normalizedLoginId } });
      if (existing) {
        res.status(409).json({ error: `Account with login ID "${normalizedLoginId}" already exists` });
        return;
      }

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            loginId: normalizedLoginId,
            passwordHash: hashPassword(String(password)),
            role: UserRole.OFFICE,
            isActive: true,
            profile: {
              create: {
                firstName: String(firstName).trim(),
                lastName: String(lastName).trim(),
                email: normalizedEmail,
                department: office.name,
                bio: `${office.name} focal person`,
              },
            },
          },
          include: { profile: true },
        });

        const staff = await tx.officeStaff.create({
          data: {
            officeId,
            userId: user.id,
            role: role === 'HEAD' ? 'HEAD' : 'FOCAL',
          },
        });

        return { user, staff };
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'OFFICE_STAFF_CREATE',
          targetEntity: 'OfficeStaff',
          targetId: created.staff.id,
          payloadDelta: {
            officeId,
            officeCode: office.code,
            loginId: created.user.loginId,
            role: created.staff.role,
          },
        },
      });

      res.status(201).json({
        id: created.staff.id,
        userId: created.user.id,
        officeId,
        role: created.staff.role,
        loginId: created.user.loginId,
        firstName: created.user.profile?.firstName ?? null,
        lastName: created.user.profile?.lastName ?? null,
        email: created.user.profile?.email ?? null,
        isActive: created.user.isActive,
      });
    } catch (error) {
      console.error('Create office staff error:', error);
      res.status(500).json({ error: 'Failed to create office focal account' });
    }
  }
);

// PATCH /api/v1/offices/:id/staff/:userId - Update focal role or active status.
officesRouter.patch(
  '/:id/staff/:userId',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const officeId = String(req.params.id);
      const userId = String(req.params.userId);
      const { role, isActive } = req.body;

      const existing = await prisma.officeStaff.findUnique({
        where: { userId },
        include: { user: { include: { profile: true } } },
      });
      if (!existing || existing.officeId !== officeId) {
        res.status(404).json({ error: 'Office staff account not found' });
        return;
      }

      const updated = await prisma.$transaction(async (tx) => {
        const staff = await tx.officeStaff.update({
          where: { id: existing.id },
          data: { ...(role !== undefined && { role: role === 'HEAD' ? 'HEAD' : 'FOCAL' }) },
        });
        const user = isActive === undefined
          ? existing.user
          : await tx.user.update({
              where: { id: userId },
              data: { isActive: Boolean(isActive) },
              include: { profile: true },
            });
        return { staff, user };
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'OFFICE_STAFF_UPDATE',
          targetEntity: 'OfficeStaff',
          targetId: updated.staff.id,
          payloadDelta: { officeId, userId, updatedFields: req.body },
        },
      });

      res.json({
        id: updated.staff.id,
        userId,
        officeId,
        role: updated.staff.role,
        loginId: updated.user.loginId,
        firstName: updated.user.profile?.firstName ?? null,
        lastName: updated.user.profile?.lastName ?? null,
        isActive: updated.user.isActive,
      });
    } catch (error) {
      console.error('Update office staff error:', error);
      res.status(500).json({ error: 'Failed to update office focal account' });
    }
  }
);
