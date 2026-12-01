import { Router, Request, Response } from 'express';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, ReqStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import {
  computeComplianceSummary,
  computeClearanceAnalytics,
  computeReportLedgers,
  listImportBatches,
  getImportBatchDetail,
  buildFullReportWorkbook,
  type ImportBatchDetail,
} from '../services/reports.service.js';
import { computeStudentAttendanceCompliance, computeStudentAttendanceComplianceBatch } from '../services/attendance.service.js';
import { computeDecisionSupport } from '../services/decisionSupport.service.js';

export const reportsRouter = Router();

// GET /api/v1/reports/summary
reportsRouter.get('/summary', authenticateToken, requireRoles(UserRole.ADMIN), async (req: Request, res: Response) => {
  try {
    const termId = typeof req.query.termId === 'string' && req.query.termId ? req.query.termId : undefined;
    const allTerms = req.query.allTerms === 'true';
    const summary = await computeComplianceSummary({ termId, allTerms });
    res.json({
      totalStudents: summary.totalStudents,
      completedCount: summary.completedCount,
      inProgressCount: summary.inProgressCount,
      needsAttentionCount: summary.needsAttentionCount,
      graduatedCount: summary.graduatedCount,
      pendingIdValidationCount: summary.pendingIdValidationCount,
      programStats: summary.programStats,
      activeTerm: summary.activeTerm,
      term: summary.term,
      termLabel: summary.termLabel,
      scope: summary.scope,
      rosterSource: summary.rosterSource,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'TERM_NOT_FOUND') {
      res.status(400).json({ error: 'Academic term not found' });
      return;
    }
    console.error('Reports summary error:', error);
    res.status(500).json({ error: 'Failed to compute reports summary' });
  }
});

// GET /api/v1/reports/analytics - Weekly clearance analytics for the active term
reportsRouter.get(
  '/analytics',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = typeof req.query.termId === 'string' && req.query.termId ? req.query.termId : undefined;
      const allTerms = req.query.allTerms === 'true';
      const analytics = await computeClearanceAnalytics({ termId, allTerms });
      if (!analytics) {
        res.status(400).json({ error: 'No active academic term configured' });
        return;
      }
      res.json(analytics);
    } catch (error) {
      if (error instanceof Error && error.message === 'TERM_NOT_FOUND') {
        res.status(400).json({ error: 'Academic term not found' });
        return;
      }
      console.error('Reports analytics error:', error);
      res.status(500).json({ error: 'Failed to compute clearance analytics' });
    }
  }
);

// GET /api/v1/reports/attendance-compliance/:studentId - Attendance compliance for a student
reportsRouter.get(
  '/attendance-compliance/:studentId',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const studentId = String(req.params.studentId);
      const compliance = await computeStudentAttendanceCompliance(studentId);
      res.json(compliance);
    } catch (error) {
      console.error('Attendance compliance error:', error);
      res.status(500).json({ error: 'Failed to compute attendance compliance' });
    }
  }
);

// GET /api/v1/reports/attendance-compliance/batch - Batch attendance compliance for multiple students
reportsRouter.post(
  '/attendance-compliance/batch',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { studentIds } = req.body;
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        res.status(400).json({ error: 'studentIds array is required' });
        return;
      }
      const compliance = await computeStudentAttendanceComplianceBatch(studentIds);
      res.json(compliance);
    } catch (error) {
      console.error('Batch attendance compliance error:', error);
      res.status(500).json({ error: 'Failed to compute batch attendance compliance' });
    }
  }
);

// GET /api/v1/reports/ledgers - Master records for the Report page grand table
reportsRouter.get(
  '/ledgers',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const termId = typeof req.query.termId === 'string' && req.query.termId ? req.query.termId : undefined;
      const allTerms = req.query.allTerms === 'true';
      const ledgers = await computeReportLedgers({ termId, allTerms });
      res.json(ledgers);
    } catch (error) {
      if (error instanceof Error && error.message === 'TERM_NOT_FOUND') {
        res.status(400).json({ error: 'Academic term not found' });
        return;
      }
      console.error('Reports ledgers error:', error);
      res.status(500).json({ error: 'Failed to load report ledgers' });
    }
  }
);

// DELETE /api/v1/reports/ledgers/memberships/:id - Admin removes an organization membership record
reportsRouter.delete(
  '/ledgers/memberships/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.orgMembership.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Membership record not found' });
        return;
      }

      await prisma.orgMembership.delete({ where: { id } });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'MEMBERSHIP_DELETE',
          targetEntity: 'OrgMembership',
          targetId: id,
          payloadDelta: { orgId: existing.orgId, userId: existing.userId },
        },
      });

      res.json({ message: 'Membership record deleted', id });
    } catch (error) {
      console.error('Membership delete error:', error);
      res.status(500).json({ error: 'Failed to delete membership record' });
    }
  }
);

// DELETE /api/v1/reports/ledgers/submissions/:id - Admin removes a submitted proof document
// from a requirement record (the requirement row itself is kept).
reportsRouter.delete(
  '/ledgers/submissions/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.studentRequirement.findUnique({ where: { id } });
      if (!existing || !existing.proofDocumentUrl) {
        res.status(404).json({ error: 'Submitted document not found' });
        return;
      }

      await prisma.studentRequirement.update({
        where: { id },
        data: {
          proofDocumentUrl: null,
          fileName: null,
          status: existing.status === ReqStatus.SUBMITTED ? ReqStatus.PENDING : existing.status,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'REQUIREMENT_DOCUMENT_DELETE',
          targetEntity: 'StudentRequirement',
          targetId: id,
          payloadDelta: { studentId: existing.studentId, fileName: existing.fileName },
        },
      });

      res.json({ message: 'Submitted document deleted', id });
    } catch (error) {
      console.error('Submitted document delete error:', error);
      res.status(500).json({ error: 'Failed to delete submitted document' });
    }
  }
);

// DELETE /api/v1/reports/ledgers/clearances/:id - Admin removes a student requirement (clearance) record
reportsRouter.delete(
  '/ledgers/clearances/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.studentRequirement.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Clearance record not found' });
        return;
      }

      await prisma.studentRequirement.delete({ where: { id } });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'CLEARANCE_DELETE',
          targetEntity: 'StudentRequirement',
          targetId: id,
          payloadDelta: { studentId: existing.studentId, requirementId: existing.requirementId, termId: existing.termId },
        },
      });

      res.json({ message: 'Clearance record deleted', id });
    } catch (error) {
      console.error('Clearance delete error:', error);
      res.status(500).json({ error: 'Failed to delete clearance record' });
    }
  }
);

// GET /api/v1/reports/import-batches - Imported File Content (Type A) batch list
reportsRouter.get(
  '/import-batches',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const batches = await listImportBatches();
      res.json(batches);
    } catch (error) {
      console.error('Reports import-batches error:', error);
      res.status(500).json({ error: 'Failed to load import batches' });
    }
  }
);

// GET /api/v1/reports/import-batches/:id - Rows of one imported file
reportsRouter.get(
  '/import-batches/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const detail = await getImportBatchDetail(String(req.params.id));
      if (!detail) {
        res.status(404).json({ error: 'Import batch not found' });
        return;
      }
      res.json(detail);
    } catch (error) {
      console.error('Reports import-batch detail error:', error);
      res.status(500).json({ error: 'Failed to load import batch detail' });
    }
  }
);

// GET /api/v1/reports/decision-support - Violation heatmap, good moral pre-screening,
// and operational turnaround metrics for the analytics dashboard
reportsRouter.get(
  '/decision-support',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const data = await computeDecisionSupport();
      res.json(data);
    } catch (error) {
      console.error('Reports decision-support error:', error);
      res.status(500).json({ error: 'Failed to compute decision support analytics' });
    }
  }
);

// GET /api/v1/reports/export - Download the full report workbook as XLSX.
// Includes the SAS clearance summary + every grand-table ledger (Type B) and
// each imported file's row contents (Type A).
reportsRouter.get('/export', authenticateToken, requireRoles(UserRole.ADMIN), async (req: Request, res: Response) => {
  try {
    const termId = typeof req.query.termId === 'string' && req.query.termId ? req.query.termId : undefined;
    const allTerms = req.query.allTerms === 'true';
    const ledgers = await computeReportLedgers({ termId, allTerms });
    const batches = await listImportBatches();
    const details: ImportBatchDetail[] = [];
    for (const batch of batches) {
      const detail = await getImportBatchDetail(batch.id);
      if (detail) details.push(detail);
    }
    const buffer = await buildFullReportWorkbook(ledgers, details);

    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="osas-sas-report-${dateStamp}.xlsx"`);
    res.end(buffer);
  } catch (error) {
    console.error('Reports export error:', error);
    res.status(500).json({ error: 'Failed to export reports' });
  }
});

// GET /api/v1/reports/activity - Recent audit-log activity for the admin dashboard
reportsRouter.get(
  '/activity',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const limitRaw = Number(req.query.limit);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 200) : 20;
      const logs = await prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          actor: {
            select: {
              loginId: true,
              role: true,
              profile: { select: { firstName: true, lastName: true } },
            },
          },
        },
      });

      const formatted = logs.map((log) => {
        const actorName = log.actor?.profile?.firstName
          ? `${log.actor.profile.firstName}${log.actor.profile.lastName ? ' ' + log.actor.profile.lastName : ''}`.trim()
          : (log.actor?.loginId ?? 'System');
        return {
          id: log.id,
          action: log.action,
          targetEntity: log.targetEntity,
          targetId: log.targetId,
          actorId: log.actorId,
          actorName,
          actorRole: log.actor?.role ?? null,
          createdAt: log.createdAt.toISOString(),
          payloadDelta: log.payloadDelta ?? null,
          ipAddress: log.ipAddress,
        };
      });

      res.json(formatted);
    } catch (error) {
      console.error('Fetch activity log error:', error);
      res.status(500).json({ error: 'Failed to retrieve activity log' });
    }
  }
);
