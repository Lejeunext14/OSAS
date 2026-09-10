import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ReqCategory } from '@prisma/client';

export const settingsRouter = Router();

const VALID_CATEGORIES = new Set<string>(Object.values(ReqCategory));

function formatDef(d: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: ReqCategory;
  targetCourse: string | null;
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
      const { name, description, category, targetCourse, isMandatory } = req.body;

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
          isMandatory: isMandatory !== undefined ? Boolean(isMandatory) : true,
          orderIndex: (maxOrder._max.orderIndex ?? 0) + 1,
          orgId: null,
        },
        include: {
          org: { select: { orgCode: true, orgName: true } },
        },
      });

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
      const { name, description, category, targetCourse, isMandatory, orderIndex } = req.body;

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

      const updated = await prisma.requirementDefinition.update({
        where: { id },
        data: {
          ...(name !== undefined && { name: name.trim() }),
          ...(description !== undefined && { description: description?.trim() || null }),
          ...(category !== undefined && { category: category as ReqCategory }),
          ...(targetCourse !== undefined && { targetCourse: targetCourse?.trim() || null }),
          ...(isMandatory !== undefined && { isMandatory: Boolean(isMandatory) }),
          ...(orderIndex !== undefined && { orderIndex: Number(orderIndex) }),
        },
        include: { org: { select: { orgCode: true, orgName: true } } },
      });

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