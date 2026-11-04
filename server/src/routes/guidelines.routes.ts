import { Router, Request, Response } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole } from '@prisma/client';
import { storeGuidelineDocument, downloadGuidelineDocument } from '../services/documentStorage.service.js';

export const guidelinesRouter = Router();

const MAX_GUIDELINE_SIZE = 25 * 1024 * 1024; // 25MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_GUIDELINE_SIZE },
});

const handleUploadError = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: unknown
): void => {
  void _next;
  if (err instanceof multer.MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      error: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 25MB limit' : `Upload failed: ${err.code}`,
    });
    return;
  }
  res.status(400).json({ error: 'Invalid file upload' });
};

function displayName(user: { loginId: string; profile?: { firstName?: string | null; lastName?: string | null } | null } | null | undefined): string {
  if (!user) return 'Unknown';
  const first = user.profile?.firstName?.trim();
  const last = user.profile?.lastName?.trim();
  const full = [first, last].filter(Boolean).join(' ').trim();
  return full || user.loginId;
}

// GET /api/v1/guidelines - List student guidelines, handbooks, and templates
guidelinesRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const categoryQuery = req.query.category ? String(req.query.category).trim() : undefined;
    const whereClause = categoryQuery ? { category: { equals: categoryQuery, mode: 'insensitive' as const } } : {};

    const list = await prisma.studentGuideline.findMany({
      where: whereClause,
      include: {
        uploadedBy: {
          include: { profile: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      list.map((g) => ({
        id: g.id,
        title: g.title,
        description: g.description,
        category: g.category,
        fileName: g.fileName,
        fileSize: g.fileSize,
        mimeType: g.mimeType,
        createdAt: g.createdAt.toISOString(),
        uploadedBy: displayName(g.uploadedBy),
      }))
    );
  } catch (error) {
    console.error('Failed to list guidelines:', error);
    res.status(500).json({ error: 'Failed to retrieve student guidelines' });
  }
});

// POST /api/v1/guidelines - Admin uploads a new student handbook/guideline
guidelinesRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  upload.single('file'),
  handleUploadError,
  async (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'A handbook or guideline file is required' });
        return;
      }

      const adminId = req.user?.userId;
      if (!adminId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const rawTitle = req.body?.title ? String(req.body.title).trim() : '';
      const title = rawTitle || file.originalname.replace(/\.[^/.]+$/, '');
      const description = req.body?.description ? String(req.body.description).trim() : null;
      const category = req.body?.category ? String(req.body.category).trim() : 'Handbook';

      const stored = await storeGuidelineDocument(file.originalname, file.buffer, file.mimetype);

      const guideline = await prisma.studentGuideline.create({
        data: {
          title,
          description,
          category,
          fileName: stored.fileName,
          fileSize: file.size,
          mimeType: file.mimetype || 'application/octet-stream',
          storageUrl: stored.url,
          uploadedById: adminId,
        },
        include: {
          uploadedBy: {
            include: { profile: true },
          },
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: adminId,
          action: 'GUIDELINE_UPLOAD',
          targetEntity: 'StudentGuideline',
          targetId: guideline.id,
          payloadDelta: {
            title: guideline.title,
            fileName: guideline.fileName,
            category: guideline.category,
          },
        },
      });

      res.status(201).json({
        id: guideline.id,
        title: guideline.title,
        description: guideline.description,
        category: guideline.category,
        fileName: guideline.fileName,
        fileSize: guideline.fileSize,
        mimeType: guideline.mimeType,
        createdAt: guideline.createdAt.toISOString(),
        uploadedBy: displayName(guideline.uploadedBy),
      });
    } catch (error) {
      console.error('Failed to upload guideline:', error);
      res.status(500).json({ error: 'Failed to upload student guideline' });
    }
  }
);

// GET /api/v1/guidelines/:id/download - Download a handbook/guideline document
guidelinesRouter.get('/:id/download', authenticateToken, async (req: Request, res: Response) => {
  try {
    const guideline = await prisma.studentGuideline.findUnique({
      where: { id: String(req.params.id) },
    });

    if (!guideline) {
      res.status(404).json({ error: 'Guideline document not found' });
      return;
    }

    const bytes = await downloadGuidelineDocument(guideline.storageUrl);
    const filename = guideline.fileName || 'handbook.pdf';

    res.setHeader('Content-Type', guideline.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
    res.end(bytes);
  } catch (error) {
    console.error('Failed to download guideline:', error);
    res.status(500).json({ error: 'Failed to download guideline document' });
  }
});

// DELETE /api/v1/guidelines/:id - Admin removes a guideline/handbook
guidelinesRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.studentGuideline.findUnique({ where: { id } });

      if (!existing) {
        res.status(404).json({ error: 'Guideline document not found' });
        return;
      }

      await prisma.studentGuideline.delete({ where: { id } });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'GUIDELINE_DELETE',
          targetEntity: 'StudentGuideline',
          targetId: id,
          payloadDelta: { title: existing.title, fileName: existing.fileName },
        },
      });

      res.json({ message: 'Guideline deleted', id });
    } catch (error) {
      console.error('Failed to delete guideline:', error);
      res.status(500).json({ error: 'Failed to delete guideline document' });
    }
  }
);
