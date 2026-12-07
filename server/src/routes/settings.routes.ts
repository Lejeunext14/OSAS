import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { isValidEmailAddress, sanitizeEmail } from '../lib/email.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ReqCategory, ReqStatus, StudentStatus, RequirementScope } from '@prisma/client';
import {
  ensureProgramDefaults,
  ensureSectionDefaults,
  ensureYearLevelDefaults,
} from '../services/academicConfig.service.js';
import { requirementAppliesToStudent } from '../services/requirementApplicability.service.js';
import { reconcileOrgRequirementAssignments } from '../services/orgClearance.service.js';

async function syncGlobalRequirementToActiveTerm(def: {
  id: string;
  orgId: string | null;
  targetCourse: string | null;
  targetStatus: StudentStatus | null;
  scope: RequirementScope | null;
}): Promise<number> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true }, select: { id: true } });
  if (!activeTerm) return 0;

  const enrolled = await prisma.enrollmentRecord.findMany({
    where: { termId: activeTerm.id, approvalStatus: 'APPROVED' },
    select: {
      studentId: true,
      student: {
        select: {
          profile: { select: { course: true, status: true } },
        },
      },
    },
  });

  const matchingStudentIds = enrolled
    .filter((row) =>
      requirementAppliesToStudent(def, {
        course: row.student.profile?.course,
        status: row.student.profile?.status,
      })
    )
    .map((row) => row.studentId);

  const res = matchingStudentIds.length > 0
    ? await prisma.studentRequirement.createMany({
      data: matchingStudentIds.map((studentId) => ({
        studentId,
        requirementId: def.id,
        termId: activeTerm.id,
        status: ReqStatus.PENDING,
      })),
      skipDuplicates: true,
    })
    : { count: 0 };

  // Reconcile existing PENDING rows so a narrowed scope does not leave stale
  // assignments. Verified and submitted rows stay as history. When the term has
  // no enrollment rows at all, the population is unknown, so leave assignments
  // alone rather than wiping them.
  if (enrolled.length > 0) {
    await prisma.studentRequirement.deleteMany({
      where: {
        requirementId: def.id,
        termId: activeTerm.id,
        status: ReqStatus.PENDING,
        ...(matchingStudentIds.length > 0
          ? { studentId: { notIn: matchingStudentIds } }
          : {}),
      },
    });
  }

  return res.count;
}

export const settingsRouter = Router();

const VALID_CATEGORIES = new Set<string>(Object.values(ReqCategory));
const VALID_STATUSES = new Set<string>(Object.values(StudentStatus));
const VALID_SCOPES = new Set<string>(Object.values(RequirementScope));

function formatDef(d: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: ReqCategory;
  targetCourse: string | null;
  targetStatus: StudentStatus | null;
  scope: RequirementScope | null;
  isMandatory: boolean;
  orderIndex: number;
  orgId: string | null;
  org: { orgCode: string; orgName: string } | null;
  createdAt: Date;
}) {
  return {
    id: d.id,
    code: d.code,
    name: d.name,
    description: d.description,
    category: d.category,
    targetCourse: d.targetCourse,
    targetStatus: d.targetStatus,
    scope: d.scope,
    isMandatory: d.isMandatory,
    orderIndex: d.orderIndex,
    orgId: d.orgId,
    orgCode: d.org?.orgCode ?? null,
    orgName: d.org?.orgName ?? null,
    createdAt: d.createdAt,
  };
}

// GET /api/v1/settings/requirements - List all requirement definitions (global + org-custom)
settingsRouter.get(
  '/requirements',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const defs = await prisma.requirementDefinition.findMany({
        include: {
          org: {
            select: { orgCode: true, orgName: true },
          },
        },
        orderBy: [{ orgId: 'asc' }, { orderIndex: 'asc' }],
      });

      res.json(defs.map(formatDef));
    } catch (error) {
      console.error('Fetch all requirement definitions error:', error);
      res.status(500).json({ error: 'Failed to retrieve requirement definitions' });
    }
  }
);

// GET /api/v1/settings/requirements/global - List only global (orgId = null) requirement definitions.
// Accessible to organizations so org Requirement pages can show the fixed SAS requirements read-only.
settingsRouter.get(
  '/requirements/global',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const defs = await prisma.requirementDefinition.findMany({
        where: { orgId: null },
        include: {
          org: {
            select: { orgCode: true, orgName: true },
          },
        },
        orderBy: { orderIndex: 'asc' },
      });

      res.json(defs.map(formatDef));
    } catch (error) {
      console.error('Fetch global requirement definitions error:', error);
      res.status(500).json({ error: 'Failed to retrieve global requirement definitions' });
    }
  }
);

// POST /api/v1/settings/requirements - Create a new global requirement definition
settingsRouter.post(
  '/requirements',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { name, description, category, targetCourse, targetStatus, scope, isMandatory } = req.body;

      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        res.status(400).json({ error: 'Name is required' });
        return;
      }
      if (name.length > 200) {
        res.status(400).json({ error: 'Name must be 200 characters or less' });
        return;
      }
      if (!category || !VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Category must be a valid ReqCategory value' });
        return;
      }
      if (scope !== undefined && scope !== null && !VALID_SCOPES.has(scope)) {
        res.status(400).json({ error: 'Scope must be a valid RequirementScope value' });
        return;
      }
      if (scope === RequirementScope.ORG_MEMBERS) {
        res.status(400).json({
          error: 'Membership-scoped requirements must be owned by an organization.',
        });
        return;
      }
      if (targetStatus && !VALID_STATUSES.has(targetStatus)) {
        res.status(400).json({ error: 'Target status must be a valid StudentStatus value' });
        return;
      }

      const code = `req_custom_${Date.now()}`;

      const maxOrder = await prisma.requirementDefinition.aggregate({
        where: { orgId: null },
        _max: { orderIndex: true },
      });

      const def = await prisma.requirementDefinition.create({
        data: {
          code,
          name: name.trim(),
          description: description?.trim() || null,
          category: category as ReqCategory,
          targetCourse: targetCourse?.trim() || null,
          targetStatus: (targetStatus as StudentStatus) || null,
          scope: (scope as RequirementScope) || null,
          isMandatory: isMandatory !== undefined ? Boolean(isMandatory) : true,
          orderIndex: (maxOrder._max.orderIndex ?? 0) + 1,
          orgId: null,
        },
        include: {
          org: { select: { orgCode: true, orgName: true } },
        },
      });

      await syncGlobalRequirementToActiveTerm(def);

      res.status(201).json(formatDef(def));
    } catch (error) {
      console.error('Create requirement definition error:', error);
      res.status(500).json({ error: 'Failed to create requirement definition' });
    }
  }
);

// PATCH /api/v1/settings/requirements/:id - Update any requirement definition
settingsRouter.patch(
  '/requirements/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { name, description, category, targetCourse, targetStatus, scope, isMandatory, orderIndex } = req.body;

      const existing = await prisma.requirementDefinition.findUnique({
        where: { id },
        include: { org: { select: { orgCode: true, orgName: true } } },
      });
      if (!existing) {
        res.status(404).json({ error: 'Requirement definition not found' });
        return;
      }

      if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
        res.status(400).json({ error: 'Name cannot be empty' });
        return;
      }
      if (name && name.length > 200) {
        res.status(400).json({ error: 'Name must be 200 characters or less' });
        return;
      }
      if (category !== undefined && !VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Category must be a valid ReqCategory value' });
        return;
      }
      if (targetStatus !== undefined && targetStatus !== null && !VALID_STATUSES.has(targetStatus)) {
        res.status(400).json({ error: 'Target status must be a valid StudentStatus value' });
        return;
      }
      if (scope !== undefined && scope !== null && !VALID_SCOPES.has(scope)) {
        res.status(400).json({ error: 'Scope must be a valid RequirementScope value' });
        return;
      }
      const effectiveScope = scope !== undefined ? scope : existing.scope;
      if (!existing.orgId && effectiveScope === RequirementScope.ORG_MEMBERS) {
        res.status(400).json({
          error: 'Membership-scoped requirements must be owned by an organization.',
        });
        return;
      }

      const updated = await prisma.requirementDefinition.update({
        where: { id },
        data: {
          ...(name !== undefined && { name: name.trim() }),
          ...(description !== undefined && { description: description?.trim() || null }),
          ...(category !== undefined && { category: category as ReqCategory }),
          ...(targetCourse !== undefined && { targetCourse: targetCourse?.trim() || null }),
          ...(targetStatus !== undefined && { targetStatus: (targetStatus as StudentStatus) || null }),
          ...(scope !== undefined && { scope: (scope as RequirementScope) || null }),
          ...(isMandatory !== undefined && { isMandatory: Boolean(isMandatory) }),
          ...(orderIndex !== undefined && { orderIndex: Number(orderIndex) }),
        },
        include: { org: { select: { orgCode: true, orgName: true } } },
      });

      // A scope, course, or status change must reconcile current assignments.
      if (scope !== undefined || targetCourse !== undefined || targetStatus !== undefined) {
        const activeTerm = await prisma.academicTerm.findFirst({
          where: { isActive: true },
          select: { id: true },
        });
        if (activeTerm) {
          if (updated.orgId) {
            const owner = await prisma.organization.findUnique({ where: { id: updated.orgId } });
            if (owner) {
              await reconcileOrgRequirementAssignments(owner, updated, activeTerm.id);
            }
          } else {
            await syncGlobalRequirementToActiveTerm(updated);
          }
        }
      }

      res.json(formatDef(updated));
    } catch (error) {
      console.error('Update requirement definition error:', error);
      res.status(500).json({ error: 'Failed to update requirement definition' });
    }
  }
);

// DELETE /api/v1/settings/requirements/:id - Delete a requirement definition
settingsRouter.delete(
  '/requirements/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.requirementDefinition.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Requirement definition not found' });
        return;
      }

      const usageCount = await prisma.studentRequirement.count({
        where: { requirementId: id },
      });

      const force = req.query.force === 'true';
      if (usageCount > 0 && !force) {
        res.status(409).json({
          error: `This requirement is assigned to ${usageCount} student record(s). Pass ?force=true to cascade-delete.`,
          usageCount,
        });
        return;
      }

      await prisma.requirementDefinition.delete({ where: { id } });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'REQUIREMENT_DELETE',
          targetEntity: 'RequirementDefinition',
          targetId: id,
          payloadDelta: { deletedCode: existing.code, usageCount },
        },
      });

      res.json({ message: 'Requirement definition deleted', id });
    } catch (error) {
      console.error('Delete requirement definition error:', error);
      res.status(500).json({ error: 'Failed to delete requirement definition' });
    }
  }
);

// ==========================================
// SAS STAFF / ADMIN ACCOUNTS MANAGEMENT
// ==========================================

// GET /api/v1/settings/staff - List all SAS staff / admin accounts
settingsRouter.get(
  '/staff',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (_req: Request, res: Response) => {
    try {
      const staffUsers = await prisma.user.findMany({
        where: {
          role: { in: [UserRole.ADMIN, UserRole.SUPERADMIN] },
        },
        include: {
          profile: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              department: true,
              bio: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      const staffList = staffUsers.map((u) => ({
        id: u.id,
        loginId: u.loginId,
        role: u.role === UserRole.SUPERADMIN ? 'SuperAdmin' : 'Admin',
        isActive: u.isActive,
        createdAt: u.createdAt,
        firstName: u.profile?.firstName ?? null,
        lastName: u.profile?.lastName ?? null,
        email: u.profile?.email ?? null,
        department: u.profile?.department ?? null,
        bio: u.profile?.bio ?? null,
      }));

      res.json(staffList);
    } catch (error) {
      console.error('Fetch staff accounts error:', error);
      res.status(500).json({ error: 'Failed to retrieve staff accounts' });
    }
  }
);

// POST /api/v1/settings/staff - Create a new SAS staff account
settingsRouter.post(
  '/staff',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const { loginId, password, firstName, lastName, email, department, role, bio } = req.body;

      if (!loginId || !password || !firstName || !lastName) {
        res.status(400).json({ error: 'Login ID, password, first name, and last name are required' });
        return;
      }

      if (String(password).length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long' });
        return;
      }

      const normalizedEmail = sanitizeEmail(email);
      if (normalizedEmail && !isValidEmailAddress(normalizedEmail)) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }

      const normalizedLoginId = String(loginId).trim();
      const existingUser = await prisma.user.findUnique({
        where: { loginId: normalizedLoginId },
      });

      if (existingUser) {
        res.status(409).json({ error: `Account with login ID "${normalizedLoginId}" already exists` });
        return;
      }

      const assignedRole =
        role === 'SuperAdmin' || role === UserRole.SUPERADMIN
          ? UserRole.SUPERADMIN
          : UserRole.ADMIN;

      const newStaff = await prisma.user.create({
        data: {
          loginId: normalizedLoginId,
          passwordHash: hashPassword(String(password)),
          role: assignedRole,
          isActive: true,
          profile: {
            create: {
              firstName: String(firstName).trim(),
              lastName: String(lastName).trim(),
              email: normalizedEmail || null,
              department: department ? String(department).trim() : 'Student Affairs and Services',
              bio: bio ? String(bio).trim() : 'SAS Personnel',
            },
          },
        },
        include: {
          profile: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STAFF_ACCOUNT_CREATE',
          targetEntity: 'User',
          targetId: newStaff.id,
          payloadDelta: {
            loginId: newStaff.loginId,
            role: newStaff.role,
            firstName: newStaff.profile?.firstName,
            lastName: newStaff.profile?.lastName,
          },
        },
      });

      res.status(201).json({
        id: newStaff.id,
        loginId: newStaff.loginId,
        role: newStaff.role === UserRole.SUPERADMIN ? 'SuperAdmin' : 'Admin',
        isActive: newStaff.isActive,
        createdAt: newStaff.createdAt,
        firstName: newStaff.profile?.firstName ?? null,
        lastName: newStaff.profile?.lastName ?? null,
        email: newStaff.profile?.email ?? null,
        department: newStaff.profile?.department ?? null,
        bio: newStaff.profile?.bio ?? null,
      });
    } catch (error) {
      console.error('Create staff account error:', error);
      res.status(500).json({ error: 'Failed to create staff account' });
    }
  }
);

// PATCH /api/v1/settings/staff/:id - Update staff profile or active status
settingsRouter.patch(
  '/staff/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { firstName, lastName, email, department, role, isActive, bio } = req.body;

      const existingStaff = await prisma.user.findUnique({
        where: { id },
        include: { profile: true },
      });

      if (!existingStaff || (existingStaff.role !== UserRole.ADMIN && existingStaff.role !== UserRole.SUPERADMIN)) {
        res.status(404).json({ error: 'Staff account not found' });
        return;
      }

      // Self-protection: cannot deactivate or remove admin rights from oneself
      if (req.user?.userId === id) {
        if (isActive === false) {
          res.status(400).json({ error: 'You cannot deactivate your own administrative account' });
          return;
        }
      }

      const sanitizedEmail = email !== undefined ? sanitizeEmail(email) : undefined;
      if (sanitizedEmail && !isValidEmailAddress(sanitizedEmail)) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }

      const updateUserData: { role?: UserRole; isActive?: boolean } = {};
      if (role !== undefined) {
        updateUserData.role =
          role === 'SuperAdmin' || role === UserRole.SUPERADMIN
            ? UserRole.SUPERADMIN
            : UserRole.ADMIN;
      }
      if (isActive !== undefined) {
        updateUserData.isActive = Boolean(isActive);
      }

      const updatedUser = await prisma.$transaction(async (tx) => {
        if (Object.keys(updateUserData).length > 0) {
          await tx.user.update({
            where: { id },
            data: updateUserData,
          });
        }

        if (firstName !== undefined || lastName !== undefined || email !== undefined || department !== undefined || bio !== undefined) {
          const normalizedEmail = sanitizedEmail;
          await tx.profile.upsert({
            where: { userId: id },
            create: {
              userId: id,
              firstName: firstName ? String(firstName).trim() : null,
              lastName: lastName ? String(lastName).trim() : null,
              email: normalizedEmail ?? null,
              department: department ? String(department).trim() : 'Student Affairs and Services',
              bio: bio ? String(bio).trim() : null,
            },
            update: {
              ...(firstName !== undefined && { firstName: String(firstName).trim() }),
              ...(lastName !== undefined && { lastName: String(lastName).trim() }),
              ...(normalizedEmail !== undefined && { email: normalizedEmail }),
              ...(department !== undefined && { department: String(department).trim() }),
              ...(bio !== undefined && { bio: String(bio).trim() }),
            },
          });
        }

        return tx.user.findUnique({
          where: { id },
          include: { profile: true },
        });
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STAFF_ACCOUNT_UPDATE',
          targetEntity: 'User',
          targetId: id,
          payloadDelta: { updatedFields: req.body },
        },
      });

      res.json({
        id: updatedUser!.id,
        loginId: updatedUser!.loginId,
        role: updatedUser!.role === UserRole.SUPERADMIN ? 'SuperAdmin' : 'Admin',
        isActive: updatedUser!.isActive,
        createdAt: updatedUser!.createdAt,
        firstName: updatedUser!.profile?.firstName ?? null,
        lastName: updatedUser!.profile?.lastName ?? null,
        department: updatedUser!.profile?.department ?? null,
        bio: updatedUser!.profile?.bio ?? null,
      });
    } catch (error) {
      console.error('Update staff account error:', error);
      res.status(500).json({ error: 'Failed to update staff account' });
    }
  }
);

// POST /api/v1/settings/staff/:id/reset-password - Reset staff password
settingsRouter.post(
  '/staff/:id/reset-password',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { newPassword } = req.body;

      if (!newPassword || String(newPassword).length < 6) {
        res.status(400).json({ error: 'New password must be at least 6 characters long' });
        return;
      }

      const existingStaff = await prisma.user.findUnique({
        where: { id },
      });

      if (!existingStaff || (existingStaff.role !== UserRole.ADMIN && existingStaff.role !== UserRole.SUPERADMIN)) {
        res.status(404).json({ error: 'Staff account not found' });
        return;
      }

      await prisma.user.update({
        where: { id },
        data: { passwordHash: hashPassword(String(newPassword)), mustChangePassword: false },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'STAFF_PASSWORD_RESET',
          targetEntity: 'User',
          targetId: id,
          payloadDelta: { loginId: existingStaff.loginId },
        },
      });

      res.json({ message: 'Staff password reset successfully', loginId: existingStaff.loginId });
    } catch (error) {
      console.error('Reset staff password error:', error);
      res.status(500).json({ error: 'Failed to reset staff password' });
    }
  }
);

// GET /api/v1/settings/programs - List configured academic programs (auto-seeds defaults if empty)
// Public: the unauthenticated student self-registration form needs this list.
settingsRouter.get('/programs', async (_req: Request, res: Response) => {
  try {
    await ensureProgramDefaults();
    const programs = await prisma.program.findMany({
      orderBy: { code: 'asc' },
    });
    res.json(programs);
  } catch (error) {
    console.error('Fetch programs error:', error);
    res.status(500).json({ error: 'Failed to retrieve programs' });
  }
});

// POST /api/v1/settings/programs - Create a new academic program
settingsRouter.post(
  '/programs',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
      const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

      if (!rawCode || rawCode.length > 32) {
        res.status(400).json({ error: 'Program code is required (max 32 characters)' });
        return;
      }
      if (!rawName || rawName.length > 200) {
        res.status(400).json({ error: 'Program name is required (max 200 characters)' });
        return;
      }

      const existing = await prisma.program.findFirst({
        where: { code: { equals: rawCode, mode: 'insensitive' } },
      });
      if (existing) {
        res.status(409).json({ error: `Program "${rawCode}" already exists` });
        return;
      }

      const created = await prisma.program.create({
        data: { code: rawCode, name: rawName, isActive: true },
      });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create program error:', error);
      res.status(500).json({ error: 'Failed to create program' });
    }
  }
);

// PATCH /api/v1/settings/programs/:id - Update a program
settingsRouter.patch(
  '/programs/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.program.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Program not found' });
        return;
      }

      const data: { code?: string; name?: string; isActive?: boolean } = {};
      if (typeof req.body?.code === 'string') {
        const nextCode = req.body.code.trim().toUpperCase();
        if (!nextCode || nextCode.length > 32) {
          res.status(400).json({ error: 'Program code must be 1–32 characters' });
          return;
        }
        if (nextCode !== existing.code) {
          const dup = await prisma.program.findFirst({
            where: { code: { equals: nextCode, mode: 'insensitive' }, NOT: { id } },
          });
          if (dup) {
            res.status(409).json({ error: `Program "${nextCode}" already exists` });
            return;
          }
        }
        data.code = nextCode;
      }
      if (typeof req.body?.name === 'string') {
        const nextName = req.body.name.trim();
        if (!nextName || nextName.length > 200) {
          res.status(400).json({ error: 'Program name must be 1–200 characters' });
          return;
        }
        data.name = nextName;
      }
      if (typeof req.body?.isActive === 'boolean') {
        data.isActive = req.body.isActive;
      }

      const updated = await prisma.program.update({ where: { id }, data });
      res.json(updated);
    } catch (error) {
      console.error('Update program error:', error);
      res.status(500).json({ error: 'Failed to update program' });
    }
  }
);

// DELETE /api/v1/settings/programs/:id - Delete a program
settingsRouter.delete(
  '/programs/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.program.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Program not found' });
        return;
      }
      await prisma.program.delete({ where: { id } });
      res.json({ message: 'Program deleted', id });
    } catch (error) {
      console.error('Delete program error:', error);
      res.status(500).json({ error: 'Failed to delete program' });
    }
  }
);

function defaultAcademicYears(): string[] {
  const now = new Date();
  // A Philippine academic year starts around June; before then we are still in
  // the school year that began the previous calendar year.
  const startYear = now.getMonth() + 1 >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return [`${startYear}-${startYear + 1}`, `${startYear + 1}-${startYear + 2}`];
}

const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{4}$/;

// GET /api/v1/settings/sections - List configured class sections
// Public: the unauthenticated student self-registration form needs this list.
settingsRouter.get('/sections', async (_req: Request, res: Response) => {
  try {
    await ensureSectionDefaults();
    const sections = await prisma.section.findMany({ orderBy: { name: 'asc' } });
    res.json(sections);
  } catch (error) {
    console.error('Fetch sections error:', error);
    res.status(500).json({ error: 'Failed to retrieve sections' });
  }
});

// POST /api/v1/settings/sections - Add a class section
settingsRouter.post(
  '/sections',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().toUpperCase() : '';
      if (!name || name.length > 16) {
        res.status(400).json({ error: 'Section name is required (max 16 characters)' });
        return;
      }

      const existing = await prisma.section.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
      });
      if (existing) {
        res.status(409).json({ error: `Section "${name}" already exists` });
        return;
      }

      const created = await prisma.section.create({ data: { name, isActive: true } });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create section error:', error);
      res.status(500).json({ error: 'Failed to create section' });
    }
  }
);

// PATCH /api/v1/settings/sections/:id - Rename or toggle a section
settingsRouter.patch(
  '/sections/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.section.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Section not found' });
        return;
      }

      const data: { name?: string; isActive?: boolean } = {};
      if (typeof req.body?.name === 'string') {
        const nextName = req.body.name.trim().toUpperCase();
        if (!nextName || nextName.length > 16) {
          res.status(400).json({ error: 'Section name must be 1–16 characters' });
          return;
        }
        if (nextName !== existing.name) {
          const dup = await prisma.section.findFirst({
            where: { name: { equals: nextName, mode: 'insensitive' }, NOT: { id } },
          });
          if (dup) {
            res.status(409).json({ error: `Section "${nextName}" already exists` });
            return;
          }
        }
        data.name = nextName;
      }
      if (typeof req.body?.isActive === 'boolean') {
        data.isActive = req.body.isActive;
      }

      const updated = await prisma.section.update({ where: { id }, data });
      res.json(updated);
    } catch (error) {
      console.error('Update section error:', error);
      res.status(500).json({ error: 'Failed to update section' });
    }
  }
);

// DELETE /api/v1/settings/sections/:id - Delete a section
settingsRouter.delete(
  '/sections/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.section.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Section not found' });
        return;
      }
      await prisma.section.delete({ where: { id } });
      res.json({ message: 'Section deleted', id });
    } catch (error) {
      console.error('Delete section error:', error);
      res.status(500).json({ error: 'Failed to delete section' });
    }
  }
);

// GET /api/v1/settings/year-levels - List configured year levels
// Public: the unauthenticated student self-registration form needs this list.
settingsRouter.get('/year-levels', async (_req: Request, res: Response) => {
  try {
    await ensureYearLevelDefaults();
    const levels = await prisma.yearLevel.findMany({
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    });
    res.json(levels);
  } catch (error) {
    console.error('Fetch year levels error:', error);
    res.status(500).json({ error: 'Failed to retrieve year levels' });
  }
});

// POST /api/v1/settings/year-levels - Add a year level
settingsRouter.post(
  '/year-levels',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (!name || name.length > 32) {
        res.status(400).json({ error: 'Year level name is required (max 32 characters)' });
        return;
      }

      const existing = await prisma.yearLevel.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
      });
      if (existing) {
        res.status(409).json({ error: `Year level "${name}" already exists` });
        return;
      }

      let order: number | undefined =
        typeof req.body?.order === 'number' && Number.isFinite(req.body.order)
          ? Math.trunc(req.body.order)
          : undefined;
      if (order === undefined) {
        const aggregate = await prisma.yearLevel.aggregate({ _max: { order: true } });
        order = (aggregate._max.order ?? 0) + 1;
      }

      const created = await prisma.yearLevel.create({ data: { name, order } });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create year level error:', error);
      res.status(500).json({ error: 'Failed to create year level' });
    }
  }
);

// PATCH /api/v1/settings/year-levels/:id - Rename, reorder, or toggle a year level
settingsRouter.patch(
  '/year-levels/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.yearLevel.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Year level not found' });
        return;
      }

      const data: { name?: string; order?: number; isActive?: boolean } = {};
      if (typeof req.body?.name === 'string') {
        const nextName = req.body.name.trim();
        if (!nextName || nextName.length > 32) {
          res.status(400).json({ error: 'Year level name must be 1–32 characters' });
          return;
        }
        if (nextName.toLowerCase() !== existing.name.toLowerCase()) {
          const dup = await prisma.yearLevel.findFirst({
            where: { name: { equals: nextName, mode: 'insensitive' }, NOT: { id } },
          });
          if (dup) {
            res.status(409).json({ error: `Year level "${nextName}" already exists` });
            return;
          }
        }
        data.name = nextName;
      }
      if (typeof req.body?.order === 'number' && Number.isFinite(req.body.order)) {
        data.order = Math.trunc(req.body.order);
      }
      if (typeof req.body?.isActive === 'boolean') {
        data.isActive = req.body.isActive;
      }

      const updated = await prisma.yearLevel.update({ where: { id }, data });
      res.json(updated);
    } catch (error) {
      console.error('Update year level error:', error);
      res.status(500).json({ error: 'Failed to update year level' });
    }
  }
);

// DELETE /api/v1/settings/year-levels/:id - Delete a year level
settingsRouter.delete(
  '/year-levels/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.yearLevel.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Year level not found' });
        return;
      }
      await prisma.yearLevel.delete({ where: { id } });
      res.json({ message: 'Year level deleted', id });
    } catch (error) {
      console.error('Delete year level error:', error);
      res.status(500).json({ error: 'Failed to delete year level' });
    }
  }
);

// GET /api/v1/settings/academic-years - List configured academic years
settingsRouter.get(
  '/academic-years',
  authenticateToken,
  async (_req: Request, res: Response) => {
    try {
      if ((await prisma.academicYear.count()) === 0) {
        await prisma.academicYear.createMany({
          data: defaultAcademicYears().map((year) => ({ year })),
          skipDuplicates: true,
        });
      }
      const years = await prisma.academicYear.findMany({ orderBy: { year: 'asc' } });
      res.json(years);
    } catch (error) {
      console.error('Fetch academic years error:', error);
      res.status(500).json({ error: 'Failed to retrieve academic years' });
    }
  }
);

// POST /api/v1/settings/academic-years - Add an academic year
settingsRouter.post(
  '/academic-years',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const year = typeof req.body?.year === 'string' ? req.body.year.trim() : '';
      if (!ACADEMIC_YEAR_PATTERN.test(year)) {
        res.status(400).json({ error: 'Academic year must use the format YYYY-YYYY (e.g. 2026-2027)' });
        return;
      }

      const existing = await prisma.academicYear.findUnique({ where: { year } });
      if (existing) {
        res.status(409).json({ error: `Academic year "${year}" already exists` });
        return;
      }

      const created = await prisma.academicYear.create({ data: { year, isActive: true } });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create academic year error:', error);
      res.status(500).json({ error: 'Failed to create academic year' });
    }
  }
);

// PATCH /api/v1/settings/academic-years/:id - Rename or toggle an academic year
settingsRouter.patch(
  '/academic-years/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.academicYear.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Academic year not found' });
        return;
      }

      const data: { year?: string; isActive?: boolean } = {};
      if (typeof req.body?.year === 'string') {
        const nextYear = req.body.year.trim();
        if (!ACADEMIC_YEAR_PATTERN.test(nextYear)) {
          res.status(400).json({ error: 'Academic year must use the format YYYY-YYYY' });
          return;
        }
        if (nextYear !== existing.year) {
          const dup = await prisma.academicYear.findUnique({ where: { year: nextYear } });
          if (dup) {
            res.status(409).json({ error: `Academic year "${nextYear}" already exists` });
            return;
          }
        }
        data.year = nextYear;
      }
      if (typeof req.body?.isActive === 'boolean') {
        data.isActive = req.body.isActive;
      }

      const updated = await prisma.academicYear.update({ where: { id }, data });
      res.json(updated);
    } catch (error) {
      console.error('Update academic year error:', error);
      res.status(500).json({ error: 'Failed to update academic year' });
    }
  }
);

// DELETE /api/v1/settings/academic-years/:id - Delete an academic year
settingsRouter.delete(
  '/academic-years/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.academicYear.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Academic year not found' });
        return;
      }
      await prisma.academicYear.delete({ where: { id } });
      res.json({ message: 'Academic year deleted', id });
    } catch (error) {
      console.error('Delete academic year error:', error);
      res.status(500).json({ error: 'Failed to delete academic year' });
    }
  }
);