import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { isValidEmailAddress, sanitizeEmail } from '../lib/email.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ReqStatus, OrgStatus, ReqCategory, RequirementScope, NotificationType, Prisma } from '@prisma/client';
import {
  resolveOrganizationRequirementDef,
  getOrgClearanceChecklist,
  assignOrgRequirementToStudents,
  backfillOrgRequirementAssignments,
  reconcileOrgRequirementAssignments,
} from '../services/orgClearance.service.js';
import { resolveRequirementScope } from '../services/requirementApplicability.service.js';
import { buildOrgChecklistWorkbook } from '../services/reports.service.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { createNotification, createNotifications } from '../services/notification.service.js';

export const organizationsRouter = Router();

// Organization deletion is a 30-day archive, not an immediate destroy. The
// org (and its login) are disabled and hidden from every org listing while an
// admin can restore it; only after the retention window may it be purged.
const ORG_ARCHIVE_RETENTION_DAYS = 30;
const ORG_ARCHIVE_RETENTION_MS = ORG_ARCHIVE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

// OrgMembership.role/status are free strings in the schema, so every write is
// validated here to keep typos from becoming real roles.
const ORG_MEMBER_ROLES = ['MEMBER', 'OFFICER', 'PRESIDENT'] as const;
const ORG_MEMBER_STATUSES = ['ACTIVE', 'INACTIVE'] as const;

type OrgMemberRole = (typeof ORG_MEMBER_ROLES)[number];

type OrgMemberWhereInput = Prisma.OrgMembershipWhereInput;

function isOrgMemberRole(value: unknown): value is OrgMemberRole {
  return typeof value === 'string' && (ORG_MEMBER_ROLES as readonly string[]).includes(value);
}

function isOrgMemberStatus(value: unknown): value is 'ACTIVE' | 'INACTIVE' {
  return typeof value === 'string' && (ORG_MEMBER_STATUSES as readonly string[]).includes(value);
}

function formatMembership(m: {
  id: string;
  userId: string;
  role: string;
  status: string;
  joinedAt: Date;
  user: { loginId: string; profile: { schoolId: string | null; firstName: string | null; lastName: string | null; course: string | null; yearLevel: string | null; section: string | null } | null };
}) {
  return {
    id: m.id,
    userId: m.userId,
    studentId: m.user.profile?.schoolId || m.user.loginId,
    name: `${m.user.profile?.firstName || ''} ${m.user.profile?.lastName || ''}`.trim(),
    course: m.user.profile?.course,
    year: m.user.profile?.yearLevel,
    section: m.user.profile?.section,
    role: m.role,
    status: m.status,
    joinedAt: m.joinedAt,
  };
}

// GET /api/v1/organizations - List all organizations
organizationsRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    if (includeArchived && req.user?.role !== UserRole.ADMIN) {
      res.status(403).json({ error: 'Only administrators can view archived organizations' });
      return;
    }

    const orgs = await prisma.organization.findMany({
      where: includeArchived ? {} : { deletedAt: null },
      include: {
        user: {
          select: {
            loginId: true,
            profile: { select: { email: true } },
          },
        },
        _count: {
          // Only active members count toward the directory total.
          select: { memberships: { where: { status: 'ACTIVE' } } },
        },
      },
      orderBy: { orgCode: 'asc' },
    });

    const now = Date.now();
    const formatted = orgs.map((o) => ({
      id: o.id,
      orgCode: o.orgCode,
      orgName: o.orgName,
      category: o.category,
      targetCourse: o.targetCourse,
      status: o.status,
      loginId: o.user?.loginId ?? `ORG-${o.orgCode}`,
      email: o.user?.profile?.email ?? null,
      memberCount: o._count.memberships,
      createdAt: o.createdAt,
      isArchived: Boolean(o.deletedAt),
      deletedAt: o.deletedAt,
      purgeAfter: o.purgeAfter,
      purgeDaysRemaining: o.purgeAfter ? Math.max(0, Math.ceil((o.purgeAfter.getTime() - now) / 86400000)) : null,
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Fetch organizations error:', error);
    res.status(500).json({ error: 'Failed to retrieve organizations' });
  }
});

// GET /api/v1/organizations/:id - Get organization details
organizationsRouter.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    const org = await prisma.organization.findFirst({
      where: {
        OR: [{ id }, { orgCode: id }],
      },
      include: {
        memberships: {
          include: {
            user: {
              include: { profile: true },
            },
          },
        },
      },
    });

    if (!org) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    // Archived orgs are invisible to everyone but admin until restored.
    if (org.deletedAt && req.user?.role !== UserRole.ADMIN) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    res.json({
      id: org.id,
      orgCode: org.orgCode,
      orgName: org.orgName,
      category: org.category,
      targetCourse: org.targetCourse,
      status: org.status,
      isArchived: Boolean(org.deletedAt),
      deletedAt: org.deletedAt,
      purgeAfter: org.purgeAfter,
      members: org.memberships.map(formatMembership),
    });
  } catch (error) {
    console.error('Fetch organization detail error:', error);
    res.status(500).json({ error: 'Failed to retrieve organization' });
  }
});

// GET /api/v1/organizations/:id/members - Paged member roster (Admin, or the org itself)
organizationsRouter.get('/:id/members', authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    if (req.user?.role !== UserRole.ADMIN && req.user?.role !== UserRole.ORGANIZATION) {
      res.status(403).json({ error: 'Only administrators and organizations can view member rosters' });
      return;
    }

    const org = await prisma.organization.findFirst({
      where: { OR: [{ id }, { orgCode: id }] },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!org || (org.deletedAt && req.user?.role !== UserRole.ADMIN)) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    if (req.user.role === UserRole.ORGANIZATION && org.userId !== req.user.userId) {
      res.status(403).json({ error: 'Organizations can only view their own members' });
      return;
    }

    const role = req.query.role ? String(req.query.role) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const search = req.query.search ? String(req.query.search).trim() : '';

    if (role !== undefined && !isOrgMemberRole(role)) {
      res.status(400).json({ error: `role must be one of ${ORG_MEMBER_ROLES.join(', ')}` });
      return;
    }
    if (status !== undefined && !isOrgMemberStatus(status)) {
      res.status(400).json({ error: `status must be one of ${ORG_MEMBER_STATUSES.join(', ')}` });
      return;
    }

    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(String(req.query.pageSize ?? '25'), 10) || 25));

    const where: OrgMemberWhereInput = {
      orgId: org.id,
      ...(role !== undefined && { role }),
      ...(status !== undefined && { status }),
      ...(search
        ? {
            user: {
              OR: [
                { loginId: { contains: search, mode: 'insensitive' } },
                { profile: { firstName: { contains: search, mode: 'insensitive' } } },
                { profile: { lastName: { contains: search, mode: 'insensitive' } } },
                { profile: { schoolId: { contains: search, mode: 'insensitive' } } },
              ],
            },
          }
        : {}),
    };

    const [memberships, total, active, inactive] = await Promise.all([
      prisma.orgMembership.findMany({
        where,
        include: { user: { include: { profile: true } } },
        orderBy: [{ status: 'asc' }, { joinedAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.orgMembership.count({ where }),
      prisma.orgMembership.count({ where: { orgId: org.id, status: 'ACTIVE' } }),
      prisma.orgMembership.count({ where: { orgId: org.id, status: 'INACTIVE' } }),
    ]);

    res.json({
      items: memberships.map(formatMembership),
      total,
      page,
      pageSize,
      counts: { total: active + inactive, active, inactive },
    });
  } catch (error) {
    console.error('Fetch organization members error:', error);
    res.status(500).json({ error: 'Failed to retrieve organization members' });
  }
});

// POST /api/v1/organizations - Create organization (Admin only)
organizationsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { orgCode, orgName, category, targetCourse, password, email, loginId: customLoginId } = req.body;

      if (!orgCode || !orgName || !category) {
        res.status(400).json({ error: 'Org code, name, and category are required' });
        return;
      }

      const normalizedEmail = sanitizeEmail(email) || null;
      if (normalizedEmail && !isValidEmailAddress(normalizedEmail)) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      if (normalizedEmail) {
        const existingEmail = await prisma.profile.findFirst({
          where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
          select: { id: true },
        });
        if (existingEmail) {
          res.status(409).json({ error: 'That email address is already linked to another account' });
          return;
        }
      }

      // Create organization login user + organization record
      const loginId = typeof customLoginId === 'string' && customLoginId.trim()
        ? customLoginId.trim().toUpperCase()
        : `ORG-${orgCode.toUpperCase()}`;
      const existingLogin = await prisma.user.findUnique({ where: { loginId }, select: { id: true } });
      if (existingLogin) {
        res.status(409).json({ error: `Username "${loginId}" is already in use` });
        return;
      }

      const initialPassword =
        typeof password === 'string' && password.trim()
          ? password.trim()
          : `${orgCode.toLowerCase()}123`;

      const user = await prisma.user.create({
        data: {
          loginId,
          passwordHash: hashPassword(initialPassword),
          role: UserRole.ORGANIZATION,
          ...(normalizedEmail
            ? {
                profile: {
                  create: {
                    firstName: orgName,
                    lastName: '',
                    email: normalizedEmail,
                  },
                },
              }
            : {}),
        },
      });

      const org = await prisma.organization.create({
        data: {
          userId: user.id,
          orgCode: orgCode.toUpperCase(),
          orgName,
          category,
          targetCourse,
          status: OrgStatus.ACTIVE,
        },
      });

      res.status(201).json({ ...org, loginId, email: normalizedEmail });
    } catch (error) {
      console.error('Create organization error:', error);
      res.status(500).json({ error: 'Failed to create organization' });
    }
  }
);

// PATCH /api/v1/organizations/:id - Update organization profile (Admin only)
organizationsRouter.patch(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { orgName, category, targetCourse, status, email } = req.body;

      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      if (status !== undefined && status !== OrgStatus.ACTIVE && status !== OrgStatus.INACTIVE) {
        res.status(400).json({ error: 'Invalid status. Expected ACTIVE or INACTIVE.' });
        return;
      }

      if (status !== undefined && org.userId) {
        await prisma.user.update({
          where: { id: org.userId },
          data: { isActive: status === OrgStatus.ACTIVE },
        });
      }

      if (email !== undefined && org.userId) {
        const normalizedEmail = sanitizeEmail(email) || null;
        if (normalizedEmail && !isValidEmailAddress(normalizedEmail)) {
          res.status(400).json({ error: 'Enter a valid email address.' });
          return;
        }
        if (normalizedEmail) {
          const conflict = await prisma.profile.findFirst({
            where: {
              email: { equals: normalizedEmail, mode: 'insensitive' },
              userId: { not: org.userId },
            },
            select: { id: true },
          });
          if (conflict) {
            res.status(409).json({ error: 'That email address is already linked to another account' });
            return;
          }
        }
        await prisma.profile.upsert({
          where: { userId: org.userId },
          update: { email: normalizedEmail },
          create: {
            userId: org.userId,
            firstName: orgName ?? org.orgName,
            lastName: '',
            email: normalizedEmail,
          },
        });
      }

      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          ...(orgName !== undefined && { orgName }),
          ...(category !== undefined && { category }),
          ...(targetCourse !== undefined && { targetCourse }),
          ...(status !== undefined && { status: status as OrgStatus }),
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'ORG_PROFILE_UPDATE',
          targetEntity: 'Organization',
          targetId: org.id,
          payloadDelta: { orgCode: org.orgCode, updatedFields: req.body },
        },
      });

      res.json(updated);
    } catch (error) {
      console.error('Update organization error:', error);
      res.status(500).json({ error: 'Failed to update organization' });
    }
  }
);

// DELETE /api/v1/organizations/:id - Archive an organization (Admin only)
// Deletion is intentionally recoverable: the org and its login are disabled and
// hidden, and it stays restorable for ORG_ARCHIVE_RETENTION_DAYS before an admin
// may purge it permanently via POST /:id/purge.
organizationsRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
        include: { user: true },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      if (org.deletedAt) {
        res.status(409).json({
          error: 'Organization is already archived and awaiting its retention window.',
          purgeAfter: org.purgeAfter,
        });
        return;
      }

      const archivedAt = new Date();
      const purgeAfter = new Date(archivedAt.getTime() + ORG_ARCHIVE_RETENTION_MS);

      await prisma.$transaction(async (tx) => {
        await tx.organization.update({
          where: { id: org.id },
          data: { status: OrgStatus.INACTIVE, deletedAt: archivedAt, purgeAfter },
        });
        if (org.userId) {
          await tx.user.update({
            where: { id: org.userId },
            data: { isActive: false },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'ORG_ARCHIVE',
            targetEntity: 'Organization',
            targetId: org.id,
            payloadDelta: {
              orgCode: org.orgCode,
              orgName: org.orgName,
              archivedAt: archivedAt.toISOString(),
              purgeAfter: purgeAfter.toISOString(),
              retentionDays: ORG_ARCHIVE_RETENTION_DAYS,
            },
          },
        });
      });

      res.json({
        message: `Organization archived. It can be restored until ${purgeAfter.toISOString()}, after which it can be deleted permanently.`,
        id: org.id,
        orgCode: org.orgCode,
        archivedAt,
        purgeAfter,
        retentionDays: ORG_ARCHIVE_RETENTION_DAYS,
      });
    } catch (error) {
      console.error('Archive organization error:', error);
      res.status(500).json({ error: 'Failed to archive organization' });
    }
  }
);

// POST /api/v1/organizations/:id/restore - Restore an archived organization (Admin only)
organizationsRouter.post(
  '/:id/restore',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
        select: { id: true, orgCode: true, orgName: true, userId: true, deletedAt: true },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      if (!org.deletedAt) {
        res.status(400).json({ error: 'Organization is not archived' });
        return;
      }

      await prisma.$transaction(async (tx) => {
        await tx.organization.update({
          where: { id: org.id },
          data: { status: OrgStatus.ACTIVE, deletedAt: null, purgeAfter: null },
        });
        if (org.userId) {
          await tx.user.update({
            where: { id: org.userId },
            data: { isActive: true },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'ORG_RESTORE',
            targetEntity: 'Organization',
            targetId: org.id,
            payloadDelta: { orgCode: org.orgCode, orgName: org.orgName },
          },
        });
      });

      res.json({ message: 'Organization restored successfully', id: org.id, orgCode: org.orgCode });
    } catch (error) {
      console.error('Restore organization error:', error);
      res.status(500).json({ error: 'Failed to restore organization' });
    }
  }
);

// POST /api/v1/organizations/:id/purge - Permanently delete an archived organization (Admin only)
// Refused until the 30-day retention window has elapsed.
organizationsRouter.post(
  '/:id/purge',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
        include: {
          _count: {
            select: {
              memberships: true,
              events: true,
              violations: true,
              archiveDocuments: true,
              customRequirements: true,
            },
          },
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      if (!org.deletedAt || !org.purgeAfter) {
        res.status(400).json({ error: 'Only archived organizations can be permanently deleted' });
        return;
      }

      if (Date.now() < org.purgeAfter.getTime()) {
        res.status(400).json({
          error: `This organization is still in its retention window. It can be purged after ${org.purgeAfter.toISOString()}.`,
          purgeAfter: org.purgeAfter,
          purgeDaysRemaining: Math.max(0, Math.ceil((org.purgeAfter.getTime() - Date.now()) / 86400000)),
        });
        return;
      }

      await prisma.$transaction(async (tx) => {
        if (org._count.customRequirements > 0) {
          await tx.requirementDefinition.deleteMany({ where: { orgId: org.id } });
        }
        if (org._count.memberships > 0) {
          await tx.orgMembership.deleteMany({ where: { orgId: org.id } });
        }
        if (org._count.events > 0) {
          await tx.calendarEvent.updateMany({
            where: { orgId: org.id },
            data: { orgId: null },
          });
        }
        if (org._count.violations > 0) {
          await tx.studentViolation.updateMany({
            where: { orgId: org.id },
            data: { orgId: null },
          });
        }
        if (org._count.archiveDocuments > 0) {
          await tx.archiveDocument.updateMany({
            where: { organizationId: org.id },
            data: { organizationId: null },
          });
        }
        await tx.organization.delete({ where: { id: org.id } });
        if (org.userId) {
          await tx.user.delete({ where: { id: org.userId } });
        }
        await tx.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'ORG_PURGE',
            targetEntity: 'Organization',
            targetId: org.id,
            payloadDelta: {
              orgCode: org.orgCode,
              orgName: org.orgName,
              archivedAt: org.deletedAt?.toISOString() ?? null,
              purgeAfter: org.purgeAfter?.toISOString() ?? null,
              dependencies: org._count,
            },
          },
        });
      });

      res.json({ message: 'Organization permanently deleted', id: org.id, orgCode: org.orgCode });
    } catch (error) {
      console.error('Purge organization error:', error);
      res.status(500).json({ error: 'Failed to permanently delete organization' });
    }
  }
);

// GET /api/v1/organizations/:id/clearance-checklist - Fetch student clearance checklist for the organization
organizationsRouter.get(
  '/:id/clearance-checklist',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const org = await prisma.organization.findFirst({
        where: {
          OR: [{ id }, { orgCode: id }],
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      // Organization accounts may only inspect their own checklist.
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own clearance checklist' });
        return;
      }

      const payload = await getOrgClearanceChecklist(org, {
        year: req.query.year ? String(req.query.year) : undefined,
        course: req.query.course ? String(req.query.course) : undefined,
        section: req.query.section ? String(req.query.section) : undefined,
        termId: req.query.termId ? String(req.query.termId) : undefined,
      });

      if (!payload) {
        res.status(400).json({ error: 'No active academic term configured' });
        return;
      }

      res.json({
        organization: payload.organization,
        orgCode: payload.orgCode,
        activeTerm: payload.activeTermLabel,
        requirementName: payload.requirementName,
        checklist: payload.checklist,
      });
    } catch (error) {
      console.error('Fetch clearance checklist error:', error);
      res.status(500).json({ error: 'Failed to retrieve clearance checklist' });
    }
  }
);

// GET /api/v1/organizations/:id/clearance-checklist/export - Download the org clearance checklist as XLSX
organizationsRouter.get(
  '/:id/clearance-checklist/export',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const org = await prisma.organization.findFirst({
        where: {
          OR: [{ id }, { orgCode: id }],
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      // Organization accounts may only export their own checklist.
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own clearance checklist' });
        return;
      }

      const payload = await getOrgClearanceChecklist(org, {
        termId: req.query.termId ? String(req.query.termId) : undefined,
      });
      if (!payload) {
        res.status(400).json({ error: 'No active academic term configured' });
        return;
      }

      const buffer = await buildOrgChecklistWorkbook(
        {
          orgName: payload.organization,
          orgCode: payload.orgCode,
          activeTerm: payload.activeTermLabel,
          requirementName: payload.requirementName,
        },
        payload.checklist
      );

      const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="osas-${payload.orgCode.toLowerCase()}-${dateStamp}.xlsx"`);
      res.end(buffer);
    } catch (error) {
      console.error('Export org clearance checklist error:', error);
      res.status(500).json({ error: 'Failed to export clearance checklist' });
    }
  }
);

// POST /api/v1/organizations/:id/clearance-checklist/bulk-update - Bulk sign-off student clearance
// SAS is the approver (decision 2026-11-23); organizations can only view this checklist.
organizationsRouter.post(
  '/:id/clearance-checklist/bulk-update',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { studentIds, status, remarks } = req.body;

      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        res.status(400).json({ error: 'studentIds array is required' });
        return;
      }

      const org = await prisma.organization.findFirst({
        where: {
          OR: [{ id }, { orgCode: id }],
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      // Organization accounts may only update their own checklist.
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own clearance checklist' });
        return;
      }

      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      if (!activeTerm) {
        res.status(400).json({ error: 'No active academic term configured' });
        return;
      }

      const reqDef = await resolveOrganizationRequirementDef(org);

      if (!reqDef) {
        res.status(404).json({ error: 'Requirement definition for organization not found' });
        return;
      }

      const targetStatus: ReqStatus = status === 'CLEARED' ? ReqStatus.CLEARED : ReqStatus.PENDING;

      // Enforce applicability: a sign-off may only touch students the
      // requirement actually applies to (members for org-owned defs).
      const scope = resolveRequirementScope({ ...reqDef, orgCode: org.orgCode });
      const eligible = await prisma.user.findMany({
        where: {
          id: { in: studentIds.map(String) },
          role: UserRole.STUDENT,
          ...(scope === RequirementScope.ORG_MEMBERS
            ? { memberships: { some: { orgId: org.id, status: 'ACTIVE' } } }
            : scope === RequirementScope.COURSE
              ? { profile: { course: reqDef.targetCourse || org.targetCourse || '' } }
              : {}),
        },
        select: { id: true },
      });
      const eligibleIds = eligible.map((s) => s.id);
      if (eligibleIds.length === 0) {
        res.status(400).json({
          error: 'None of the selected students are eligible for this requirement (check membership/course scope)',
        });
        return;
      }

      // Upsert/Update student requirement records in transaction
      const updates = await prisma.$transaction(
        eligibleIds.map((studentId: string) =>
          prisma.studentRequirement.upsert({
            where: {
              studentId_requirementId_termId: {
                studentId,
                requirementId: reqDef.id,
                termId: activeTerm.id,
              },
            },
            create: {
              studentId,
              requirementId: reqDef.id,
              termId: activeTerm.id,
              status: targetStatus,
              verifiedById: req.user?.userId,
              verifiedAt: targetStatus === ReqStatus.CLEARED ? new Date() : null,
              remarks: remarks || `Bulk updated by ${org.orgCode}`,
            },
            update: {
              status: targetStatus,
              verifiedById: req.user?.userId,
              verifiedAt: targetStatus === ReqStatus.CLEARED ? new Date() : null,
              remarks: remarks || `Bulk updated by ${org.orgCode}`,
            },
          })
        )
      );

      // Create Audit Log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'BULK_CLEARANCE_SIGN_OFF',
          targetEntity: 'StudentRequirement',
          targetId: org.id,
          payloadDelta: { orgCode: org.orgCode, updatedCount: updates.length, status: targetStatus },
        },
      });

      await createNotifications(
        updates.map((u) => ({
          userId: u.studentId,
          type: NotificationType.CLEARANCE,
          title: targetStatus === ReqStatus.CLEARED ? 'Clearance Signed Off' : 'Clearance Reopened',
          message: targetStatus === ReqStatus.CLEARED
            ? `${org.orgName} signed off your clearance requirement.`
            : `${org.orgName} reopened your clearance requirement. ${remarks ? `Remarks: ${remarks}` : ''}`.trim(),
          link: '/student',
        }))
      );

      res.json({
        message: `Successfully updated ${updates.length} student${updates.length === 1 ? '' : 's'}`,
        updatedCount: updates.length,
        skippedCount: studentIds.length - eligibleIds.length,
        status: targetStatus,
      });
    } catch (error) {
      console.error('Bulk update clearance checklist error:', error);
      res.status(500).json({ error: 'Failed to update clearance checklist' });
    }
  }
);

// ─────────────────────────────────────────────────────────────
// Org-Custom Requirement Definition CRUD
// ─────────────────────────────────────────────────────────────

// GET /api/v1/organizations/:id/requirements - List custom requirement definitions for this org
organizationsRouter.get(
  '/:id/requirements',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only view their own requirements' });
        return;
      }

      const defs = await prisma.requirementDefinition.findMany({
        where: { orgId: org.id },
        orderBy: { orderIndex: 'asc' },
      });

      // Self-heal requirements created before assignments were made on create,
      // so they show up on member profiles and the Master Checklist.
      if (defs.length > 0) {
        const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
        if (activeTerm) {
          await backfillOrgRequirementAssignments(org, activeTerm.id);
        }
      }

      const serialize = (d: typeof defs[number], isPrimary: boolean) => ({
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
        createdAt: d.createdAt,
        isPrimary,
      });

      // `includePrimary=true` returns the org's resolved clearance requirement
      // first (the definition orgs verify students against), followed by the
      // custom definitions the org owns. Consumers that only need the custom
      // list (settings counts, student-detail matching) keep the default.
      const includePrimary = req.query.includePrimary === 'true';
      const primary = includePrimary ? await resolveOrganizationRequirementDef(org) : null;

      res.json([
        ...(primary ? [serialize(primary, true)] : []),
        ...defs.filter((d) => d.id !== primary?.id).map((d) => serialize(d, false)),
      ]);
    } catch (error) {
      console.error('Fetch org requirements error:', error);
      res.status(500).json({ error: 'Failed to retrieve org requirements' });
    }
  }
);

// POST /api/v1/organizations/:id/requirements - Create a custom requirement for this org
organizationsRouter.post(
  '/:id/requirements',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own requirements' });
        return;
      }

      const { name, description, targetCourse, isMandatory, scope } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        res.status(400).json({ error: 'Name is required' });
        return;
      }
      if (name.length > 200) {
        res.status(400).json({ error: 'Name must be 200 characters or less' });
        return;
      }
      if (scope !== undefined && !Object.values(RequirementScope).includes(scope)) {
        res.status(400).json({ error: 'scope must be a valid RequirementScope value' });
        return;
      }

      // Organization accounts cannot widen their own requirement beyond their
      // members. SSG keeps its campus-wide default; only ADMIN may choose
      // ALL_STUDENTS or a target course through this route.
      const isOrgActor = req.user?.role === UserRole.ORGANIZATION;
      const resolvedScope = isOrgActor
        ? (org.orgCode.toUpperCase() === 'SSG'
          ? RequirementScope.ALL_STUDENTS
          : RequirementScope.ORG_MEMBERS)
        : (scope ??
          (org.orgCode.toUpperCase() === 'SSG'
            ? RequirementScope.ALL_STUDENTS
            : RequirementScope.ORG_MEMBERS));
      const resolvedTargetCourse = isOrgActor ? null : (targetCourse?.trim() || null);

      // Generate a unique code based on org code and timestamp
      const code = `req_${org.orgCode.toLowerCase()}_custom_${Date.now()}`;

      // Determine next orderIndex for this org
      const maxOrder = await prisma.requirementDefinition.aggregate({
        where: { orgId: org.id },
        _max: { orderIndex: true },
      });

      const def = await prisma.requirementDefinition.create({
        data: {
          code,
          name: name.trim(),
          description: description?.trim() || null,
          category: ReqCategory.ORGANIZATION,
          isMandatory: isMandatory !== undefined ? Boolean(isMandatory) : true,
          targetCourse: resolvedTargetCourse,
          scope: resolvedScope,
          orderIndex: (maxOrder._max.orderIndex ?? 0) + 1,
          orgId: org.id,
        },
      });

      // Assign the new requirement to the students it applies to so it appears
      // on member profiles and in the Master Checklist right away.
      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      const assignedCount = activeTerm
        ? await assignOrgRequirementToStudents(org, def, activeTerm.id)
        : 0;

      res.status(201).json({
        assignedCount,
        id: def.id,
        code: def.code,
        name: def.name,
        description: def.description,
        category: def.category,
        targetCourse: def.targetCourse,
        targetStatus: def.targetStatus,
        scope: def.scope,
        isMandatory: def.isMandatory,
        orderIndex: def.orderIndex,
        orgId: def.orgId,
        createdAt: def.createdAt,
        isPrimary: false,
      });
    } catch (error) {
      console.error('Create org requirement error:', error);
      res.status(500).json({ error: 'Failed to create org requirement' });
    }
  }
);

// PATCH /api/v1/organizations/:id/requirements/:reqId - Update a custom requirement
organizationsRouter.patch(
  '/:id/requirements/:reqId',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const reqId = String(req.params.reqId);
      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own requirements' });
        return;
      }

      const existing = await prisma.requirementDefinition.findFirst({
        where: { id: reqId, orgId: org.id },
      });
      if (!existing) {
        res.status(404).json({ error: 'Requirement definition not found' });
        return;
      }

      const { name, description, targetCourse, isMandatory, scope } = req.body;
      if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
        res.status(400).json({ error: 'Name cannot be empty' });
        return;
      }
      if (name && name.length > 200) {
        res.status(400).json({ error: 'Name must be 200 characters or less' });
        return;
      }
      if (scope !== undefined && scope !== null && !Object.values(RequirementScope).includes(scope)) {
        res.status(400).json({ error: 'scope must be a valid RequirementScope value' });
        return;
      }

      // Organizations may edit the label and mandatory flag of their own
      // requirements, but scope and course targeting stay ADMIN-only.
      const isOrgActor = req.user?.role === UserRole.ORGANIZATION;
      const updated = await prisma.requirementDefinition.update({
        where: { id: reqId },
        data: {
          ...(name !== undefined && { name: name.trim() }),
          ...(description !== undefined && { description: description?.trim() || null }),
          ...(!isOrgActor && targetCourse !== undefined && { targetCourse }),
          ...(isMandatory !== undefined && { isMandatory: Boolean(isMandatory) }),
          ...(!isOrgActor && scope !== undefined && { scope }),
        },
      });

      // A scope or target-course change must not leave stale PENDING rows.
      if (!isOrgActor && (scope !== undefined || targetCourse !== undefined)) {
        const activeTerm = await prisma.academicTerm.findFirst({
          where: { isActive: true },
          select: { id: true },
        });
        if (activeTerm) {
          await reconcileOrgRequirementAssignments(org, updated, activeTerm.id);
        }
      }

      res.json({
        id: updated.id,
        code: updated.code,
        name: updated.name,
        description: updated.description,
        category: updated.category,
        targetCourse: updated.targetCourse,
        targetStatus: updated.targetStatus,
        scope: updated.scope,
        isMandatory: updated.isMandatory,
        orderIndex: updated.orderIndex,
        orgId: updated.orgId,
        createdAt: updated.createdAt,
        isPrimary: false,
      });
    } catch (error) {
      console.error('Update org requirement error:', error);
      res.status(500).json({ error: 'Failed to update org requirement' });
    }
  }
);

// DELETE /api/v1/organizations/:id/requirements/:reqId - Delete a custom requirement
organizationsRouter.delete(
  '/:id/requirements/:reqId',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const reqId = String(req.params.reqId);
      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only delete their own requirements' });
        return;
      }

      const existing = await prisma.requirementDefinition.findFirst({
        where: { id: reqId, orgId: org.id },
      });
      if (!existing) {
        res.status(404).json({ error: 'Requirement definition not found' });
        return;
      }

      // Prevent deleting seeded/global requirements from org route
      if (!existing.orgId) {
        res.status(403).json({ error: 'Cannot delete system-level requirements from organization route' });
        return;
      }

      // Check how many StudentRequirement rows exist
      const usageCount = await prisma.studentRequirement.count({
        where: { requirementId: reqId },
      });

      const force = req.query.force === 'true';
      if (usageCount > 0 && !force) {
        res.status(409).json({
          error: `This requirement is assigned to ${usageCount} student record(s). Pass ?force=true to delete anyway (this will cascade).`,
          usageCount,
        });
        return;
      }

      await prisma.requirementDefinition.delete({ where: { id: reqId } });

      // Audit log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'REQUIREMENT_DELETE',
          targetEntity: 'RequirementDefinition',
          targetId: reqId,
          payloadDelta: { orgCode: org.orgCode, deletedCode: existing.code, usageCount },
        },
      });

      res.json({ message: 'Requirement definition deleted', id: reqId });
    } catch (error) {
      console.error('Delete org requirement error:', error);
      res.status(500).json({ error: 'Failed to delete org requirement' });
    }
  }
);

// POST /api/v1/organizations/:id/members - Add a student member to the organization
organizationsRouter.post(
  '/:id/members',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { userId } = req.body;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const org = await prisma.organization.findFirst({
        where: {
          OR: [{ id }, { orgCode: id }],
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      // Organization accounts may only add members to their own organization.
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own members' });
        return;
      }

      const target = await prisma.user.findUnique({
        where: { id: String(userId) },
        include: { profile: true },
      });

      if (!target || target.role !== UserRole.STUDENT) {
        res.status(404).json({ error: 'Student not found' });
        return;
      }

      const existing = await prisma.orgMembership.findUnique({
        where: { orgId_userId: { orgId: org.id, userId: target.id } },
      });

      if (existing) {
        res.status(409).json({ error: 'Student is already a member of this organization' });
        return;
      }

      const [membership] = await prisma.$transaction([
        prisma.orgMembership.create({
          data: {
            orgId: org.id,
            userId: target.id,
            role: 'MEMBER',
            status: 'ACTIVE',
          },
        }),
        prisma.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'MEMBER_ADD',
            targetEntity: 'OrgMembership',
            targetId: org.id,
            payloadDelta: { orgCode: org.orgCode, userId: target.id },
          },
        }),
      ]);

      // Assign any org-custom requirements the new member must fulfill for the active term.
      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      if (activeTerm) {
        await RuleEngineService.syncOrgCustomRequirements(target.id, org.id, activeTerm.id);
      }

      await createNotification({
        userId: target.id,
        type: NotificationType.SYSTEM,
        title: 'Organization Membership Added',
        message: `You are now a member of ${org.orgName} (${org.orgCode}).`,
      });

      res.status(201).json({
        id: membership.id,
        userId: target.id,
        studentId: target.profile?.schoolId || target.loginId,
        name: `${target.profile?.firstName || ''} ${target.profile?.lastName || ''}`.trim(),
        course: target.profile?.course,
        year: target.profile?.yearLevel,
        section: target.profile?.section,
        role: 'MEMBER',
        status: 'ACTIVE',
        joinedAt: membership.joinedAt,
      });
    } catch (error) {
      console.error('Add organization member error:', error);
      res.status(500).json({ error: 'Failed to add organization member' });
    }
  }
);

// DELETE /api/v1/organizations/:id/members/:userId - Remove a student member from the organization
organizationsRouter.delete(
  '/:id/members/:userId',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const userId = String(req.params.userId);

      const org = await prisma.organization.findFirst({
        where: {
          OR: [{ id }, { orgCode: id }],
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      // Organization accounts may only remove members from their own organization.
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own members' });
        return;
      }

      const membership = await prisma.orgMembership.findUnique({
        where: { orgId_userId: { orgId: org.id, userId } },
      });

      if (!membership) {
        res.status(404).json({ error: 'Member not found in this organization' });
        return;
      }

      await prisma.orgMembership.delete({
        where: { id: membership.id },
      });

      // Remove outstanding requirement rows this org assigned to the former
      // member so their profile no longer shows an obligation they cannot
      // satisfy. CLEARED rows are kept as historical clearance evidence.
      const orgDefs = await prisma.requirementDefinition.findMany({
        where: { orgId: org.id },
        select: { id: true },
      });
      if (orgDefs.length > 0) {
        await prisma.studentRequirement.deleteMany({
          where: {
            studentId: userId,
            requirementId: { in: orgDefs.map((d) => d.id) },
            status: { not: ReqStatus.CLEARED },
          },
        });
      }

      // Create audit log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'MEMBER_REMOVE',
          targetEntity: 'OrgMembership',
          targetId: org.id,
          payloadDelta: {
            orgCode: org.orgCode,
            userId,
            role: membership.role,
            status: membership.status,
          },
        },
      });

      await createNotification({
        userId,
        type: NotificationType.SYSTEM,
        title: 'Organization Membership Removed',
        message: `You are no longer a member of ${org.orgName} (${org.orgCode}).`,
      });

      res.json({ message: 'Member removed successfully', userId });
    } catch (error) {
      console.error('Remove organization member error:', error);
      res.status(500).json({ error: 'Failed to remove organization member' });
    }
  }
);

// PATCH /api/v1/organizations/:id/members/:userId - Update member role/status
organizationsRouter.patch(
  '/:id/members/:userId',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const userId = String(req.params.userId);
      const { role, status } = req.body;

      if (role !== undefined && !isOrgMemberRole(role)) {
        res.status(400).json({ error: `role must be one of ${ORG_MEMBER_ROLES.join(', ')}` });
        return;
      }
      if (status !== undefined && !isOrgMemberStatus(status)) {
        res.status(400).json({ error: `status must be one of ${ORG_MEMBER_STATUSES.join(', ')}` });
        return;
      }
      if (role === undefined && status === undefined) {
        res.status(400).json({ error: 'role or status is required' });
        return;
      }

      const org = await prisma.organization.findFirst({
        where: {
          OR: [{ id }, { orgCode: id }],
        },
      });

      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      // Organization accounts may only update members of their own organization.
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own members' });
        return;
      }

      const membership = await prisma.orgMembership.findUnique({
        where: { orgId_userId: { orgId: org.id, userId } },
      });

      if (!membership) {
        res.status(404).json({ error: 'Member not found in this organization' });
        return;
      }

      // Fetch user details
      const user = await prisma.user.findUnique({
        where: { id: membership.userId },
        include: { profile: true },
      });

      const updated = await prisma.orgMembership.update({
        where: { id: membership.id },
        data: {
          ...(role !== undefined && { role }),
          ...(status !== undefined && { status }),
        },
      });

      // Create audit log (with the previous values so role/status changes are traceable).
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'MEMBER_UPDATE',
          targetEntity: 'OrgMembership',
          targetId: org.id,
          payloadDelta: {
            orgCode: org.orgCode,
            userId,
            previousRole: membership.role,
            previousStatus: membership.status,
            role: updated.role,
            status: updated.status,
          },
        },
      });

      await createNotification({
        userId,
        type: NotificationType.SYSTEM,
        title: 'Organization Membership Updated',
        message: `${org.orgName} (${org.orgCode}) updated your membership: role ${updated.role}, status ${updated.status}.`,
      });

      res.json({
        id: updated.id,
        userId: updated.userId,
        studentId: user?.profile?.schoolId || user?.loginId,
        name: `${user?.profile?.firstName || ''} ${user?.profile?.lastName || ''}`.trim(),
        course: user?.profile?.course,
        year: user?.profile?.yearLevel,
        section: user?.profile?.section,
        role: updated.role,
        status: updated.status,
        joinedAt: updated.joinedAt,
      });
    } catch (error) {
      console.error('Update organization member error:', error);
      res.status(500).json({ error: 'Failed to update organization member' });
    }
  }
);

// POST /api/v1/organizations/:id/requirements/reorder - Reorder custom requirements
organizationsRouter.post(
  '/:id/requirements/reorder',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { orderIds } = req.body;

      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only manage their own requirements' });
        return;
      }

      if (!Array.isArray(orderIds) || orderIds.length === 0) {
        res.status(400).json({ error: 'orderIds array is required' });
        return;
      }

      // Only definitions this org owns may be reordered; validate before writing
      // so a stray id cannot rewrite another organization's ordering.
      const uniqueIds = Array.from(new Set(orderIds.map((reqId) => String(reqId))));
      const owned = await prisma.requirementDefinition.findMany({
        where: { id: { in: uniqueIds }, orgId: org.id },
        select: { id: true },
      });
      if (owned.length !== uniqueIds.length) {
        res.status(400).json({ error: 'orderIds must reference requirements owned by this organization' });
        return;
      }

      await prisma.$transaction(
        uniqueIds.map((reqId, index) =>
          prisma.requirementDefinition.update({
            where: { id: reqId },
            data: { orderIndex: index + 1 },
          })
        )
      );

      // Create audit log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'REQUIREMENT_REORDER',
          targetEntity: 'RequirementDefinition',
          targetId: org.id,
          payloadDelta: { orgCode: org.orgCode, newOrder: orderIds },
        },
      });

      res.json({ message: 'Requirements reordered successfully', orderIds });
    } catch (error) {
      console.error('Reorder requirements error:', error);
      res.status(500).json({ error: 'Failed to reorder requirements' });
    }
  }
);

// GET /api/v1/organizations/:id/reports/summary - Org compliance summary
organizationsRouter.get(
  '/:id/reports/summary',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only view their own reports' });
        return;
      }

      const reqDef = await resolveOrganizationRequirementDef(org);

      if (!reqDef) {
        res.status(404).json({ error: 'Requirement definition for organization not found' });
        return;
      }

      // Reuse the clearance checklist so the Reports center and the org
      // dashboard can never disagree about a semester's numbers.
      const requestedTermId = typeof req.query.termId === 'string' && req.query.termId ? req.query.termId : undefined;
      const payload = await getOrgClearanceChecklist(org, {}, requestedTermId);
      if (!payload) {
        res.status(400).json({ error: 'Academic term not found' });
        return;
      }

      const totalStudents = payload.checklist.length;
      const clearedCount = payload.checklist.filter((row) => row.status === ReqStatus.CLEARED).length;
      const pendingCount = payload.checklist.filter((row) => row.status === ReqStatus.PENDING).length;
      const complianceRate = totalStudents > 0 ? Math.round((clearedCount / totalStudents) * 100) : 0;

      res.json({
        organization: org.orgName,
        orgCode: org.orgCode,
        activeTerm: payload.activeTermLabel,
        totalStudents,
        clearedCount,
        pendingCount,
        complianceRate,
      });
    } catch (error) {
      console.error('Org reports summary error:', error);
      res.status(500).json({ error: 'Failed to retrieve org reports summary' });
    }
  }
);

// GET /api/v1/organizations/:id/reports/analytics - Org violation analytics
organizationsRouter.get(
  '/:id/reports/analytics',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const org = await prisma.organization.findFirst({
        where: { OR: [{ id }, { orgCode: id }] },
      });
      if (!org) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      if (req.user?.role === UserRole.ORGANIZATION && org.userId !== req.user?.userId) {
        res.status(403).json({ error: 'Organizations can only view their own reports' });
        return;
      }

      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      if (!activeTerm) {
        res.status(400).json({ error: 'No active academic term configured' });
        return;
      }

      const reqDef = await resolveOrganizationRequirementDef(org);

      if (!reqDef) {
        res.status(404).json({ error: 'Requirement definition for organization not found' });
        return;
      }

      // Get all students in this org
      const students = await prisma.orgMembership.findMany({
        where: { orgId: org.id, status: 'ACTIVE' },
        include: { user: { include: { profile: true } } },
      });

      const studentIds = students.map((m) => m.userId);

      // Get violations for students in this org
      const violations = await prisma.studentViolation.findMany({
        where: {
          studentId: { in: studentIds },
          orgId: org.id,
        },
        include: { org: true },
      });

      // Calculate violation stats
      const totalViolations = violations.length;
      const majorViolations = violations.filter((v) => v.severity === 'MAJOR').length;
      const minorViolations = violations.filter((v) => v.severity === 'MINOR').length;
      const activeViolations = violations.filter((v) => v.status === 'ACTIVE_RECORD').length;

      res.json({
        organization: org.orgName,
        orgCode: org.orgCode,
        activeTerm: activeTerm.academicYear,
        totalViolations,
        majorViolations,
        minorViolations,
        activeViolations,
      });
    } catch (error) {
      console.error('Org reports analytics error:', error);
      res.status(500).json({ error: 'Failed to retrieve org reports analytics' });
    }
  }
);
