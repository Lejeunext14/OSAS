import { Router, Request, Response } from 'express';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole } from '@prisma/client';
import {
  listBackups,
  createManualBackup,
  restoreBackup,
  getBackupSchedule,
  updateBackupSchedule,
  runScheduledBackupJob,
} from '../services/backup.service.js';

export const backupsRouter = Router();

// GET /api/v1/backups - List backup records (Admin)
backupsRouter.get('/', authenticateToken, requireRoles(UserRole.ADMIN), async (_req: Request, res: Response) => {
  try {
    const result = await listBackups();
    if (!result.ok) {
      res.status(result.status).json({ error: 'error' in result ? result.error : 'Backup operation failed' });
      return;
    }
    res.status(result.status).json(result.data);
  } catch (error) {
    console.error('List backups error:', error);
    res.status(500).json({ error: 'Failed to list backups' });
  }
});

// GET /api/v1/backups/schedule - Get automated backup schedule and retention config (Admin)
backupsRouter.get('/schedule', authenticateToken, requireRoles(UserRole.ADMIN), async (_req: Request, res: Response) => {
  try {
    const schedule = await getBackupSchedule();
    res.json(schedule);
  } catch (error) {
    console.error('Get backup schedule error:', error);
    res.status(500).json({ error: 'Failed to get backup schedule' });
  }
});

// PUT /api/v1/backups/schedule - Update automated backup schedule and retention config (Admin)
backupsRouter.put('/schedule', authenticateToken, requireRoles(UserRole.ADMIN), async (req: Request, res: Response) => {
  try {
    const { frequency, cleanupRule, enabled } = req.body || {};
    const result = await updateBackupSchedule({ frequency, cleanupRule, enabled });
    if (!result.ok) {
      res.status(result.status).json({ error: 'error' in result ? result.error : 'Failed to update schedule' });
      return;
    }
    res.status(result.status).json(result.data);
  } catch (error) {
    console.error('Update backup schedule error:', error);
    res.status(500).json({ error: 'Failed to update backup schedule' });
  }
});

// POST /api/v1/backups/schedule/run - Trigger scheduled automated backup job immediately (Admin)
backupsRouter.post('/schedule/run', authenticateToken, requireRoles(UserRole.ADMIN), async (_req: Request, res: Response) => {
  try {
    const result = await runScheduledBackupJob();
    if (!result.ok) {
      res.status(result.status).json({ error: 'error' in result ? result.error : 'Scheduled backup run failed' });
      return;
    }
    res.status(result.status).json(result.data);
  } catch (error) {
    console.error('Run scheduled backup error:', error);
    res.status(500).json({ error: 'Failed to run scheduled backup' });
  }
});

// POST /api/v1/backups/manual - Trigger an immediate database snapshot (Admin)
backupsRouter.post('/manual', authenticateToken, requireRoles(UserRole.ADMIN), async (_req: Request, res: Response) => {
  try {
    const result = await createManualBackup();
    if (!result.ok) {
      res.status(result.status).json({ error: 'error' in result ? result.error : 'Backup operation failed' });
      return;
    }
    res.status(result.status).json(result.data);
  } catch (error) {
    console.error('Manual backup error:', error);
    res.status(500).json({ error: 'Failed to create backup' });
  }
});

// POST /api/v1/backups/:id/restore?dryRun=true - Restore from a snapshot (Admin); dryRun = pre-flight verify
backupsRouter.post('/:id/restore', authenticateToken, requireRoles(UserRole.ADMIN), async (req: Request, res: Response) => {
  try {
    const dryRun = String(req.query.dryRun).toLowerCase() === 'true';
    const result = await restoreBackup(String(req.params.id), dryRun);
    if (!result.ok) {
      res.status(result.status).json({ error: 'error' in result ? result.error : 'Restore failed' });
      return;
    }
    res.status(result.status).json(dryRun ? result.data : { message: result.message, ...(result.data as object) });
  } catch (error) {
    console.error('Restore backup error:', error);
    res.status(500).json({ error: 'Failed to restore backup' });
  }
});