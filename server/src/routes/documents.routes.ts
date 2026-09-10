import { Router, Request, Response } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole } from '@prisma/client';
import { storeArchiveDocument, downloadArchiveDocument } from '../services/documentStorage.service.js';
import { buildImportBatchWorkbook, type ImportBatchRow } from '../services/reports.service.js';

export const documentsRouter = Router();

const MAX_DOC_SIZE = 15 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOC_SIZE },
});

const handleUploadError: (
  err: unknown,
  req: Request,
  res: Response,
  _next: unknown
) => void = (err, _req, res, // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next) => {
  if (err instanceof multer.MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 15MB limit' : `Upload failed: ${err.code}` });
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

async function serializeDocument(doc: {
  id: string;
  originalName: string;
  mimeType: string | null;
  fileSize: number | null;
  category: string | null;
  description: string | null;
  status: string;
  createdAt: Date;
  uploadedByName: string;
  originType: 'organization' | 'sas';
  orgCode?: string | null;
  orgName?: string | null;
}) {
  return {
    id: doc.id,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    category: doc.category,
    description: doc.description,
    status: doc.status,
    uploadedBy: doc.uploadedByName,
    uploadedAt: doc.createdAt.toISOString(),
    origin: {
      type: doc.originType,
      orgCode: doc.orgCode ?? null,
      orgName: doc.orgName ?? null,
    },
  };
}

function orgConfigFor(userRole: UserRole, organization: { id: string; category: string | null } | null | undefined, categoryFromBody: unknown)
  : { orgId: string | null; status: 'PENDING' | 'VERIFIED'; defaultCategory: string | null } {
  const isOrg = userRole === UserRole.ORGANIZATION;
  const cat = categoryFromBody !== undefined && categoryFromBody !== '' ? String(categoryFromBody) : (isOrg ? (organization?.category ?? null) : null);
  return {
    orgId: isOrg ? (organization?.id ?? null) : null,
    status: isOrg ? 'PENDING' : 'VERIFIED',
    defaultCategory: cat,
  };
}

// GET /api/v1/documents - Organization Archive. Admin sees everything; organizations see their own uploads.
documentsRouter.get(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const me = await prisma.user.findUnique({
        where: { id: req.user?.userId },
        include: { organization: true },
      });

      const where = me?.role === UserRole.ORGANIZATION
        ? { organizationId: me.organization?.id ?? null }
        : {};

      const docs = await prisma.archiveDocument.findMany({
        where,
        include: { uploadedBy: { include: { profile: true } }, organization: true },
        orderBy: { createdAt: 'desc' },
      });

      const rows = await Promise.all(docs.map((d) => serializeDocument({
        id: d.id,
        originalName: d.originalName,
        mimeType: d.mimeType,
        fileSize: d.fileSize,
        category: d.category,
        description: d.description,
        status: d.status,
        createdAt: d.createdAt,
        uploadedByName: displayName(d.uploadedBy),
        originType: d.organizationId ? 'organization' : 'sas',
        orgCode: d.organization?.orgCode,
        orgName: d.organization?.orgName,
      })));

      res.json(rows);
    } catch (error) {
      console.error('Archive list error:', error);
      res.status(500).json({ error: 'Failed to list archive documents' });
    }
  }
);

// POST /api/v1/documents - Upload a file to the Organization Archive.
// Organizations' uploads land as PENDING; SAS/admin uploads are VERIFIED immediately.
documentsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.ORGANIZATION),
  upload.single('file'),
  handleUploadError,
  async (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'A document file is required (multipart field "file")' });
        return;
      }

      const me = await prisma.user.findUnique({
        where: { id: req.user?.userId },
        include: { organization: true },
      });
      if (!me) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { orgId, status, defaultCategory } = orgConfigFor(
        me.role,
        me.organization,
        req.body?.category
      );

      const stored = await storeArchiveDocument(file.originalname, file.buffer, file.mimetype);

      const doc = await prisma.archiveDocument.create({
        data: {
          uploadedById: me.id,
          organizationId: orgId,
          originalName: file.originalname,
          storageUrl: stored.url,
          mimeType: file.mimetype || null,
          fileSize: file.size,
          category: defaultCategory,
          description: req.body?.description ? String(req.body.description) : null,
          status,
          ...(status === 'VERIFIED'
            ? { verifiedById: me.id, verifiedAt: new Date() }
            : {}),
        },
        include: { uploadedBy: { include: { profile: true } }, organization: true },
      });

      await prisma.auditLog.create({
        data: {
          actorId: me.id,
          action: 'DOCUMENT_UPLOAD',
          targetEntity: 'ArchiveDocument',
          targetId: doc.id,
          payloadDelta: { originalName: doc.originalName, category: doc.category, status: doc.status },
        },
      });

      res.status(201).json(await serializeDocument({
        id: doc.id,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        category: doc.category,
        description: doc.description,
        status: doc.status,
        createdAt: doc.createdAt,
        uploadedByName: displayName(doc.uploadedBy),
        originType: doc.organizationId ? 'organization' : 'sas',
        orgCode: doc.organization?.orgCode,
        orgName: doc.organization?.orgName,
      }));
    } catch (error) {
      console.error('Archive upload error:', error);
      res.status(500).json({ error: 'Failed to upload document' });
    }
  }
);

// POST /api/v1/documents/publish-import - Admin publishes a successful data-import
// batch to the Organization Archive as a PENDING document. The document's bytes
// are an XLSX snapshot of the batch's uploaded rows; verification marks it
// visible in the reports.
documentsRouter.post(
  '/publish-import',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const batchId = String(req.body?.batchId || '');
      if (!batchId) {
        res.status(400).json({ error: 'batchId is required' });
        return;
      }
      const actorId = req.user?.userId;
      if (!actorId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const batch = await prisma.importBatch.findUnique({
        where: { id: batchId },
        include: { document: true },
      });
      if (!batch) {
        res.status(404).json({ error: 'Import batch not found' });
        return;
      }
      if (batch.document) {
        res.status(409).json({ error: 'This import is already published to the archive', documentId: batch.document.id });
        return;
      }

      const workbook = await buildImportBatchWorkbook({
        fileName: batch.fileName,
        term: batch.term,
        rows: Array.isArray(batch.rows) ? (batch.rows as unknown as ImportBatchRow[]) : [],
        createdCount: batch.createdCount,
        updatedCount: batch.updatedCount,
      });

      const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const baseName = batch.fileName.replace(/\.(csv|txt|xlsx)$/i, '') || 'Data Import';
      const stored = await storeArchiveDocument(
        `${baseName}.xlsx`,
        Buffer.from(workbook),
        mime
      );

      const doc = await prisma.archiveDocument.create({
        data: {
          uploadedById: actorId,
          originalName: stored.fileName || `${baseName}.xlsx`,
          storageUrl: stored.url,
          mimeType: mime,
          fileSize: Buffer.byteLength(workbook),
          category: 'Data Import',
          description: `Publishing of imported student records (${batch.createdCount} created, ${batch.updatedCount} updated) for ${batch.term}.`,
          status: 'PENDING',
          batchId: batch.id,
        },
        include: { uploadedBy: { include: { profile: true } }, organization: true },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'DOCUMENT_PUBLISH_IMPORT',
          targetEntity: 'ArchiveDocument',
          targetId: doc.id,
          payloadDelta: { batchId: batch.id, fileName: batch.fileName },
        },
      });

      res.status(201).json(await serializeDocument({
        id: doc.id,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        category: doc.category,
        description: doc.description,
        status: doc.status,
        createdAt: doc.createdAt,
        uploadedByName: displayName(doc.uploadedBy),
        originType: doc.organizationId ? 'organization' : 'sas',
        orgCode: doc.organization?.orgCode,
        orgName: doc.organization?.orgName,
      }));
    } catch (error) {
      console.error('Archive publish-import error:', error);
      res.status(500).json({ error: 'Failed to publish import to the archive' });
    }
  }
);

// GET /api/v1/documents/:id/download - Download an archive document.
documentsRouter.get('/:id/download', authenticateToken, async (req: Request, res: Response) => {
  try {
    const doc = await prisma.archiveDocument.findUnique({
      where: { id: String(req.params.id) },
      include: { organization: true },
    });
    if (!doc) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    const me = await prisma.user.findUnique({
      where: { id: req.user?.userId },
      include: { organization: true },
    });
    const isOrgOwned = doc.organizationId ? me?.organization?.id === doc.organizationId : false;
    if (me?.role === UserRole.ORGANIZATION && !isOrgOwned) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const bytes = await downloadArchiveDocument(doc.storageUrl);
    const filename = doc.originalName || doc.storageUrl.split('/').pop() || 'document';
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
    res.end(bytes);
  } catch (error) {
    console.error('Archive download error:', error);
    res.status(500).json({ error: 'Failed to download document' });
  }
});

// PATCH /api/v1/documents/:id/verify - Admin marks an organization upload as verified.
documentsRouter.patch(
  '/:id/verify',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const doc = await prisma.archiveDocument.findUnique({ where: { id: String(req.params.id) } });
      if (!doc) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      if (doc.status === 'VERIFIED') {
        res.json({ id: doc.id, status: doc.status });
        return;
      }

      const updated = await prisma.archiveDocument.update({
        where: { id: doc.id },
        data: { status: 'VERIFIED', verifiedById: req.user?.userId, verifiedAt: new Date() },
        include: { uploadedBy: { include: { profile: true } }, organization: true },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'DOCUMENT_VERIFY',
          targetEntity: 'ArchiveDocument',
          targetId: doc.id,
          payloadDelta: { originalName: doc.originalName },
        },
      });

      res.json(await serializeDocument({
        id: updated.id,
        originalName: updated.originalName,
        mimeType: updated.mimeType,
        fileSize: updated.fileSize,
        category: updated.category,
        description: updated.description,
        status: updated.status,
        createdAt: updated.createdAt,
        uploadedByName: displayName(updated.uploadedBy),
        originType: updated.organizationId ? 'organization' : 'sas',
        orgCode: updated.organization?.orgCode,
        orgName: updated.organization?.orgName,
      }));
    } catch (error) {
      console.error('Archive verify error:', error);
      res.status(500).json({ error: 'Failed to verify document' });
    }
  }
);

// DELETE /api/v1/documents/:id - Admin removes an archive document.
documentsRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.SUPERADMIN),
  async (req: Request, res: Response) => {
    try {
      const doc = await prisma.archiveDocument.findUnique({ where: { id: String(req.params.id) } });
      if (!doc) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }

      await prisma.archiveDocument.delete({ where: { id: doc.id } });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'DOCUMENT_DELETE',
          targetEntity: 'ArchiveDocument',
          targetId: doc.id,
          payloadDelta: { originalName: doc.originalName },
        },
      });

      res.json({ message: 'Document deleted', id: doc.id });
    } catch (error) {
      console.error('Archive delete error:', error);
      res.status(500).json({ error: 'Failed to delete document' });
    }
  }
);