import { Router, Request, Response } from 'express';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole } from '@prisma/client';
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
    const summary = await computeComplianceSummary();
    res.json({
      totalStudents: summary.totalStudents,
      completedCount: summary.completedCount,
      inProgressCount: summary.inProgressCount,
      needsAttentionCount: summary.needsAttentionCount,
      graduatedCount: summary.graduatedCount,
      departmentStats: summary.departmentStats,
      activeTerm: summary.activeTerm,
    });
  } catch (error) {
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
      const analytics = await computeClearanceAnalytics();
      if (!analytics) {
        res.status(400).json({ error: 'No active academic term configured' });
        return;
      }
      res.json(analytics);
    } catch (error) {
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
      const ledgers = await computeReportLedgers();
      res.json(ledgers);
    } catch (error) {
      console.error('Reports ledgers error:', error);
      res.status(500).json({ error: 'Failed to load report ledgers' });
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
    const ledgers = await computeReportLedgers();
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
