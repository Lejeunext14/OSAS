import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ViolationSeverity, ViolationStatus, NotificationType, Prisma, Organization } from '@prisma/client';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { createNotification } from '../services/notification.service.js';

export const violationsRouter = Router();

/**
 * Resolve the Organization record for the currently authenticated ORGANIZATION
 * user. Returns null for Admin actors (they are not org-scoped).
 */
async function resolveActorOrg(req: Request): Promise<Organization | null> {
  if (req.user?.role !== UserRole.ORGANIZATION) return null;
  const org = await prisma.organization.findFirst({
    where: { userId: req.user.userId },
  });
  return org;
}

/**
 * Format a StudentViolation DB row into the API response shape.
 */
function formatViolation(v: Prisma.StudentViolationGetPayload<{
  include: {
    student: { include: { profile: true } };
    encodedBy: { include: { profile: true } };
    org: true;
  };
}>) {
  return {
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
    student: {
      id: v.student.id,
      loginId: v.student.loginId,
      schoolId: v.student.profile?.schoolId || v.student.loginId,
      name: `${v.student.profile?.firstName || ''} ${v.student.profile?.lastName || ''}`.trim(),
      course: v.student.profile?.course,
      yearLevel: v.student.profile?.yearLevel,
      section: v.student.profile?.section,
    },
    encodedBy: v.encodedBy
      ? {
          id: v.encodedBy.id,
          name: `${v.encodedBy.profile?.firstName || ''} ${v.encodedBy.profile?.lastName || ''}`.trim(),
        }
      : null,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// GET /api/v1/violations
// Admin: all violations, filterable by studentId/severity/status/search
// Organization: only violations filed by their own org
// ---------------------------------------------------------------------------
violationsRouter.get(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const { studentId, severity, status, search } = req.query;
      const actorOrg = await resolveActorOrg(req);

      // Hidden by default: only orgs whose clearance process uses violations
      // (SAS opt-in) may read them, and then only their own filed records.
      if (actorOrg && !actorOrg.showViolations) {
        res.json([]);
        return;
      }

      const where: Prisma.StudentViolationWhereInput = {};

      // Orgs can only see their own violations
      if (actorOrg) {
        where.orgId = actorOrg.id;
      }

      if (studentId) where.studentId = String(studentId);
      if (severity && Object.values(ViolationSeverity).includes(severity as ViolationSeverity)) {
        where.severity = severity as ViolationSeverity;
      }
      if (status && Object.values(ViolationStatus).includes(status as ViolationStatus)) {
        where.status = status as ViolationStatus;
      }

      if (search) {
        const query = String(search);
        where.OR = [
          { caseNumber: { contains: query, mode: 'insensitive' } },
          { offenseTitle: { contains: query, mode: 'insensitive' } },
          { student: { profile: { firstName: { contains: query, mode: 'insensitive' } } } },
          { student: { profile: { lastName: { contains: query, mode: 'insensitive' } } } },
          { student: { loginId: { contains: query, mode: 'insensitive' } } },
        ];
      }

      const violations = await prisma.studentViolation.findMany({
        where,
        include: {
          student: { include: { profile: true } },
          encodedBy: { include: { profile: true } },
          org: true,
        },
        orderBy: { incidentDate: 'desc' },
      });

      res.json(violations.map(formatViolation));
    } catch (error) {
      console.error('Fetch violations error:', error);
      res.status(500).json({ error: 'Failed to fetch violation records' });
    }
  }
);

// ---------------------------------------------------------------------------
// POST /api/v1/violations
// Admin: create violation for any student, no orgId set
// Organization: create violation scoped to their org; membership check applies
//   (SSG is exempt — they cover all students)
// ---------------------------------------------------------------------------
violationsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const {
        studentId,
        caseNumber,
        offenseTitle,
        description,
        severity = ViolationSeverity.MINOR,
        status = ViolationStatus.UNDER_INVESTIGATION,
        incidentDate,
        sanctionDetails,
      } = req.body;

      if (!studentId || !offenseTitle || !description) {
        res.status(400).json({ error: 'studentId, offenseTitle, and description are required' });
        return;
      }

      // Resolve the acting org (null for admins)
      const actorOrg = await resolveActorOrg(req);

      // Verify the student exists
      const student = await prisma.user.findFirst({
        where: {
          OR: [{ id: studentId }, { loginId: studentId }],
          role: UserRole.STUDENT,
        },
      });

      if (!student) {
        res.status(404).json({ error: 'Student record not found' });
        return;
      }

      // For org users: enforce membership check (SSG is exempt — campus-wide)
      if (actorOrg) {
        const isSSG = actorOrg.orgCode.toUpperCase() === 'SSG';
        if (!isSSG) {
          const membership = await prisma.orgMembership.findFirst({
            where: {
              orgId: actorOrg.id,
              userId: student.id,
              status: 'ACTIVE',
            },
          });
          if (!membership) {
            res.status(403).json({
              error: `Student is not an active member of ${actorOrg.orgName}`,
            });
            return;
          }
        }
      }

      // Auto-generate case number if not provided
      const finalCaseNumber =
        caseNumber ||
        `CASE-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}${actorOrg ? `-${actorOrg.orgCode}` : ''}`;

      const violation = await prisma.studentViolation.create({
        data: {
          studentId: student.id,
          caseNumber: finalCaseNumber,
          offenseTitle,
          description,
          severity,
          status,
          incidentDate: incidentDate ? new Date(incidentDate) : new Date(),
          sanctionDetails,
          encodedById: req.user?.userId,
          orgId: actorOrg?.id ?? null,
        },
        include: {
          student: { include: { profile: true } },
          encodedBy: { include: { profile: true } },
          org: true,
        },
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'VIOLATION_LOGGED',
          targetEntity: 'StudentViolation',
          targetId: violation.id,
          payloadDelta: {
            caseNumber: violation.caseNumber,
            offenseTitle: violation.offenseTitle,
            severity: violation.severity,
            studentId: student.id,
            orgId: actorOrg?.id ?? null,
            orgCode: actorOrg?.orgCode ?? null,
          },
        },
      });

      // Recalculate Good Moral status
      const goodMoral = await RuleEngineService.evaluateGoodMoralEligibility(student.id);

      await createNotification({
        userId: student.id,
        type: NotificationType.VIOLATION,
        title: 'Violation Record Filed',
        message: `A ${violation.severity.toLowerCase()} violation (${violation.caseNumber}) was filed against you: ${violation.offenseTitle}.${actorOrg ? ` Filed by ${actorOrg.orgName}.` : ''}`,
        link: '/student',
      });

      res.status(201).json({
        violation: formatViolation(violation),
        goodMoralEvaluation: goodMoral,
      });
    } catch (error) {
      console.error('Create violation error:', error);
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'P2002') {
        res.status(409).json({ error: 'A violation with this case number already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to record violation' });
    }
  }
);

// ---------------------------------------------------------------------------
// PATCH /api/v1/violations/:id
// Admin: update any violation
// Organization: update only their own violations (orgId === actorOrg.id)
//   Orgs may set status to DISMISSED but cannot expunge (delete)
// ---------------------------------------------------------------------------
violationsRouter.patch(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const {
        status,
        severity,
        sanctionDetails,
        resolutionNotes,
        isResolved,
        offenseTitle,
        description,
      } = req.body;

      const existing = await prisma.studentViolation.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Violation record not found' });
        return;
      }

      // Org users can only edit their own violations
      const actorOrg = await resolveActorOrg(req);
      if (actorOrg && existing.orgId !== actorOrg.id) {
        res.status(403).json({ error: 'You can only update violations filed by your organization' });
        return;
      }

      const updateData: Record<string, unknown> = {};
      if (status !== undefined) updateData.status = status;
      if (severity !== undefined) updateData.severity = severity;
      if (sanctionDetails !== undefined) updateData.sanctionDetails = sanctionDetails;
      if (resolutionNotes !== undefined) updateData.resolutionNotes = resolutionNotes;
      if (offenseTitle !== undefined) updateData.offenseTitle = offenseTitle;
      if (description !== undefined) updateData.description = description;

      if (isResolved !== undefined) {
        updateData.isResolved = Boolean(isResolved);
        if (isResolved) {
          updateData.resolvedAt = new Date();
          if (!updateData.status || updateData.status === ViolationStatus.UNDER_INVESTIGATION) {
            updateData.status = ViolationStatus.RESOLVED;
          }
        } else {
          updateData.resolvedAt = null;
        }
      }

      const updated = await prisma.studentViolation.update({
        where: { id },
        data: updateData,
        include: {
          student: { include: { profile: true } },
          encodedBy: { include: { profile: true } },
          org: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'VIOLATION_UPDATED',
          targetEntity: 'StudentViolation',
          targetId: updated.id,
          payloadDelta: updateData as Prisma.InputJsonValue,
        },
      });

      const goodMoral = await RuleEngineService.evaluateGoodMoralEligibility(updated.studentId);

      if (updated.status !== existing.status || updated.isResolved !== existing.isResolved) {
        await createNotification({
          userId: updated.studentId,
          type: NotificationType.VIOLATION,
          title: updated.isResolved ? 'Violation Resolved' : 'Violation Case Updated',
          message: updated.isResolved
            ? `Your violation case ${updated.caseNumber} (${updated.offenseTitle}) has been resolved.`
            : `Your violation case ${updated.caseNumber} (${updated.offenseTitle}) is now ${updated.status.replace(/_/g, ' ').toLowerCase()}.`,
          link: '/student',
        });
      }

      res.json({
        violation: formatViolation(updated),
        goodMoralEvaluation: goodMoral,
      });
    } catch (error) {
      console.error('Update violation error:', error);
      res.status(500).json({ error: 'Failed to update violation record' });
    }
  }
);

// ---------------------------------------------------------------------------
// DELETE /api/v1/violations/:id — Admin only (expunge)
// ---------------------------------------------------------------------------
violationsRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.studentViolation.findUnique({ where: { id } });

      if (!existing) {
        res.status(404).json({ error: 'Violation record not found' });
        return;
      }

      await prisma.$transaction([
        prisma.studentViolation.delete({ where: { id } }),
        prisma.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'VIOLATION_EXPUNGED',
            targetEntity: 'StudentViolation',
            targetId: id,
            payloadDelta: {
              caseNumber: existing.caseNumber,
              studentId: existing.studentId,
              orgId: existing.orgId,
            },
          },
        }),
      ]);

      const goodMoral = await RuleEngineService.evaluateGoodMoralEligibility(existing.studentId);

      res.json({
        message: 'Violation successfully expunged',
        goodMoralEvaluation: goodMoral,
      });
    } catch (error) {
      console.error('Delete violation error:', error);
      res.status(500).json({ error: 'Failed to delete violation record' });
    }
  }
);
