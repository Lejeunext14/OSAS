import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware';
import { UserRole } from '@prisma/client';
import { DataIntegrationService } from '../services/dataIntegration.service';

export const dataIntegrationRouter = Router();

// POST /api/v1/data-integration/preview - Parse file content and suggest mapping
dataIntegrationRouter.post(
  '/preview',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { fileContent, rawRows } = req.body;

      let headers: string[] = [];
      let rows: Record<string, string>[] = [];

      if (fileContent && typeof fileContent === 'string') {
        const parsed = DataIntegrationService.parseCsv(fileContent);
        headers = parsed.headers;
        rows = parsed.rows;
      } else if (Array.isArray(rawRows) && rawRows.length > 0) {
        headers = Object.keys(rawRows[0]);
        rows = rawRows;
      } else {
        res.status(400).json({ error: 'fileContent string or rawRows array is required' });
        return;
      }

      const suggestedMapping = DataIntegrationService.suggestMapping(headers);
      const sampleRows = rows.slice(0, 5);

      res.json({
        headers,
        suggestedMapping,
        totalRows: rows.length,
        sampleRows,
      });
    } catch (error) {
      console.error('Spreadsheet preview error:', error);
      res.status(500).json({ error: 'Failed to parse spreadsheet file' });
    }
  }
);

// POST /api/v1/data-integration/validate - Pre-flight validation & duplicate checks
dataIntegrationRouter.post(
  '/validate',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { fileContent, rawRows, mapping } = req.body;

      let rows: Record<string, string>[] = [];

      if (fileContent && typeof fileContent === 'string') {
        const parsed = DataIntegrationService.parseCsv(fileContent);
        rows = parsed.rows;
      } else if (Array.isArray(rawRows)) {
        rows = rawRows;
      } else {
        res.status(400).json({ error: 'Data payload is required for validation' });
        return;
      }

      const validationResult = await DataIntegrationService.validateRecords(
        rows,
        mapping || DataIntegrationService.suggestMapping(Object.keys(rows[0] || {}))
      );

      res.json(validationResult);
    } catch (error) {
      console.error('Spreadsheet validation error:', error);
      res.status(500).json({ error: 'Failed to validate spreadsheet data' });
    }
  }
);

// POST /api/v1/data-integration/execute-import - Transactional batch import execution
dataIntegrationRouter.post(
  '/execute-import',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { validRecords, fileName } = req.body;

      if (!Array.isArray(validRecords) || validRecords.length === 0) {
        res.status(400).json({ error: 'validRecords array is required' });
        return;
      }

      const result = await DataIntegrationService.executeBatchImport(validRecords, {
        fileName: fileName || 'batch_import.csv',
        actorId: req.user?.userId,
      });

      res.json(result);
    } catch (error) {
      console.error('Spreadsheet execution error:', error);
      res.status(500).json({ error: 'Batch import execution failed' });
    }
  }
);

// GET /api/v1/data-integration/history - Import audit history
dataIntegrationRouter.get(
  '/history',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const history = await prisma.auditLog.findMany({
        where: { action: 'DATA_IMPORT_BATCH' },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });

      const formatted = history.map((h) => {
        const delta = (h.payloadDelta as Record<string, unknown>) || {};
        return {
          id: h.id,
          fileName: String(delta.fileName || 'Spreadsheet Import'),
          importedCount: Number(delta.importedCount || 0),
          term: String(delta.term || 'Active Semester'),
          date: h.createdAt,
        };
      });

      res.json(formatted);
    } catch (error) {
      console.error('Fetch import history error:', error);
      res.status(500).json({ error: 'Failed to retrieve import history' });
    }
  }
);
