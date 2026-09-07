import { Router, Request, Response } from 'express';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware';
import { UserRole } from '@prisma/client';
import { computeComplianceSummary, buildSasWorkbook } from '../services/reports.service';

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
      departmentStats: summary.departmentStats,
      activeTerm: summary.activeTerm,
    });
  } catch (error) {
    console.error('Reports summary error:', error);
    res.status(500).json({ error: 'Failed to compute reports summary' });
  }
});

// GET /api/v1/reports/export - Download the SAS compliance report as XLSX
reportsRouter.get('/export', authenticateToken, requireRoles(UserRole.ADMIN), async (req: Request, res: Response) => {
  try {
    const summary = await computeComplianceSummary();
    const buffer = await buildSasWorkbook(summary);

    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="omsc-sas-report-${dateStamp}.xlsx"`);
    res.end(buffer);
  } catch (error) {
    console.error('Reports export error:', error);
    res.status(500).json({ error: 'Failed to export reports' });
  }
});