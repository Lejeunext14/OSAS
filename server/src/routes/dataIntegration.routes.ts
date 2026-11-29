import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, NotificationType } from '@prisma/client';
import { DataIntegrationService, ImportValidationError } from '../services/dataIntegration.service.js';
import { notifyRoles } from '../services/notification.service.js';

export const dataIntegrationRouter = Router();

// Multer config: in-memory storage, allow only spreadsheet/text file extensions
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    if (name.endsWith('.xls')) {
      // ExcelJS only reads OOXML (.xlsx). Legacy BIFF .xls is not supported.
      cb(new Error('.xls files are not supported. Please convert to .xlsx or upload a .csv/.txt file.'));
      return;
    }
    const allowed = /\.(csv|txt|xlsx)$/i;
    if (!allowed.test(name)) {
      cb(new Error('Unsupported file type. Upload a .csv, .txt, or .xlsx file.'));
      return;
    }
    cb(null, true);
  },
});

// Wraps multer middleware so file-upload errors (bad type, too large) are
// returned as JSON instead of Express's default HTML error page.
function uploadFile(req: Request, res: Response, next: NextFunction) {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const message = err instanceof Error ? err.message : 'File upload failed';
      res.status(400).json({ error: message });
      return;
    }
    next();
  });
}

async function resolveRows(
  file?: Express.Multer.File,
  fileContent?: unknown,
  rawRows?: unknown
): Promise<{ headers: string[]; rows: Record<string, string>[]; fileName?: string }> {
  if (file) {
    const parsed = await DataIntegrationService.parseSpreadsheet(file.buffer, file.originalname);
    return { headers: parsed.headers, rows: parsed.rows, fileName: file.originalname };
  }

  if (fileContent && typeof fileContent === 'string') {
    const parsed = DataIntegrationService.parseCsv(fileContent);
    return { headers: parsed.headers, rows: parsed.rows };
  }

  if (Array.isArray(rawRows) && rawRows.length > 0) {
    return { headers: Object.keys(rawRows[0]), rows: rawRows };
  }

  return { headers: [], rows: [] };
}

// Extracts a column mapping from either a parsed object body or a stringified
// JSON value (which is how mapping arrives over multipart FormData).
function parseMapping(raw: unknown): Record<string, string> | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, string>;
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
    } catch {
      /* fall through to undefined */
    }
  }
  return undefined;
}

// POST /api/v1/data-integration/preview - Upload/parse spreadsheet and suggest mapping
dataIntegrationRouter.post(
  '/preview',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  uploadFile,
  async (req: Request, res: Response) => {
    try {
      const { headers, rows, fileName } = await resolveRows(
        req.file,
        req.body?.fileContent,
        req.body?.rawRows
      );

      if (rows.length === 0) {
        res.status(400).json({ error: 'No data rows found in the uploaded file' });
        return;
      }

      const suggestedMapping = DataIntegrationService.suggestMapping(headers);
      const sampleRows = rows.slice(0, 5);

      res.json({
        fileName: fileName || null,
        headers,
        suggestedMapping,
        totalRows: rows.length,
        sampleRows,
      });
    } catch (error) {
      console.error('Spreadsheet preview error:', error);
      const message = error instanceof Error ? error.message : 'Failed to parse spreadsheet file';
      res.status(400).json({ error: message });
    }
  }
);

// POST /api/v1/data-integration/validate - Pre-flight validation & duplicate checks
dataIntegrationRouter.post(
  '/validate',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  uploadFile,
  async (req: Request, res: Response) => {
    try {
      const { headers, rows, fileName } = await resolveRows(
        req.file,
        req.body?.fileContent,
        req.body?.rawRows
      );

      if (rows.length === 0) {
        res.status(400).json({ error: 'No data rows found in the uploaded file' });
        return;
      }

      const validationResult = await DataIntegrationService.validateRecords(
        rows,
        parseMapping(req.body?.mapping) || DataIntegrationService.suggestMapping(headers)
      );

      res.json({
        ...validationResult,
        fileName: fileName || null,
      });
    } catch (error) {
      console.error('Spreadsheet validation error:', error);
      const message = error instanceof Error ? error.message : 'Failed to validate spreadsheet data';
      res.status(400).json({ error: message });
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
      const { validRecords, fileName, resolutions, termId } = req.body;

      if (!Array.isArray(validRecords) || validRecords.length === 0) {
        res.status(400).json({ error: 'validRecords array is required' });
        return;
      }

      const targetTermId = typeof termId === 'string' ? termId.trim() : '';
      if (!targetTermId) {
        res.status(400).json({ error: 'Select the academic term to import students into.' });
        return;
      }

      const term = await prisma.academicTerm.findUnique({ where: { id: targetTermId } });
      if (!term) {
        res.status(400).json({ error: 'The selected academic term was not found.' });
        return;
      }

      const result = await DataIntegrationService.executeBatchImport(
        validRecords,
        {
          fileName: fileName || 'batch_import.csv',
          actorId: req.user?.userId,
          term: { id: term.id, academicYear: term.academicYear, term: term.term },
        },
        Array.isArray(resolutions) ? resolutions : []
      );

      await notifyRoles(
        [UserRole.ADMIN, UserRole.SUPERADMIN],
        {
          type: NotificationType.SYSTEM,
          title: 'Data Import Completed',
          message: `${result.importedCount} records imported and ${result.updatedCount} updated from ${fileName || 'the uploaded file'}.`,
          link: '/admin/data-integration',
        },
        { excludeUserId: req.user?.userId }
      );

      res.json(result);
    } catch (error) {
      if (error instanceof ImportValidationError) {
        res.status(400).json({
          error: error.message,
          invalidCount: error.invalidCount,
          invalidRecords: error.invalidRecords,
        });
        return;
      }
      console.error('Spreadsheet execution error:', error);
      res.status(500).json({ error: 'Batch import execution failed' });
    }
  }
);

// GET /api/v1/data-integration/template - Download the generic student-import template
dataIntegrationRouter.get(
  '/template',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (_req: Request, res: Response) => {
    try {
      const buffer = await DataIntegrationService.buildStudentImportTemplate();
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="student-import-template.xlsx"');
      res.send(buffer);
    } catch (error) {
      console.error('Import template generation error:', error);
      res.status(500).json({ error: 'Failed to generate the student import template' });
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
          updatedCount: Number(delta.updatedCount || 0),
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

// DELETE /api/v1/data-integration/history/:id - Admin deletes an import history record
dataIntegrationRouter.delete(
  '/history/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const auditLog = await prisma.auditLog.findUnique({
        where: { id },
      });

      if (!auditLog || auditLog.action !== 'DATA_IMPORT_BATCH') {
        res.status(404).json({ error: 'Import history record not found' });
        return;
      }

      const delta = (auditLog.payloadDelta as Record<string, unknown>) || {};
      const fileName = String(delta.fileName || 'Spreadsheet Import');

      // Delete the audit log entry
      await prisma.auditLog.delete({ where: { id } });

      // Clean up any corresponding import batches or archive documents with matching fileName if unlinked
      if (fileName && fileName !== 'Spreadsheet Import') {
        await prisma.importBatch.deleteMany({
          where: { fileName },
        });
      }

      // Record an audit log for the deletion
      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'DATA_IMPORT_HISTORY_DELETE',
          targetEntity: 'AuditLog',
          targetId: id,
          payloadDelta: {
            deletedLogId: id,
            fileName,
            term: typeof delta.term === 'string' ? delta.term : String(delta.term ?? ''),
          },
        },
      });

      res.json({ message: 'Import history record deleted successfully', id });
    } catch (error) {
      console.error('Delete import history error:', error);
      res.status(500).json({ error: 'Failed to delete import history record' });
    }
  }
);
