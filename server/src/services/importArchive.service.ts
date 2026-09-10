import { prisma } from '../lib/prisma.js';
import { buildImportBatchWorkbook, type ImportBatchRow } from './reports.service.js';
import { storeArchiveDocument } from './documentStorage.service.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface PublishableImportBatch {
  id: string;
  fileName: string;
  term: string;
  rows: unknown;
  createdCount: number;
  updatedCount: number;
}

/**
 * Publishes a successful import batch into the Organization Archive as a PENDING
 * 'Data Import' document (SAS origin). The stored bytes are an XLSX snapshot of
 * the file's sanitized rows, so the archive always contains a downloadable copy.
 */
export async function publishImportBatchToArchive(batch: PublishableImportBatch, actorId: string): Promise<{ id: string }> {
  const workbook = await buildImportBatchWorkbook({
    fileName: batch.fileName,
    term: batch.term,
    rows: Array.isArray(batch.rows) ? (batch.rows as unknown as ImportBatchRow[]) : [],
    createdCount: batch.createdCount,
    updatedCount: batch.updatedCount,
  });

  const baseName = batch.fileName.replace(/\.(csv|txt|xlsx)$/i, '') || 'Data Import';
  const stored = await storeArchiveDocument(`${baseName}.xlsx`, Buffer.from(workbook), XLSX_MIME);

  const doc = await prisma.archiveDocument.create({
    data: {
      uploadedById: actorId,
      originalName: stored.fileName || `${baseName}.xlsx`,
      storageUrl: stored.url,
      mimeType: XLSX_MIME,
      fileSize: Buffer.byteLength(workbook),
      category: 'Data Import',
      description: `Published imported student records (${batch.createdCount} created, ${batch.updatedCount} updated) for ${batch.term}.`,
      status: 'PENDING',
      batchId: batch.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: 'DOCUMENT_PUBLISH_IMPORT',
      targetEntity: 'ArchiveDocument',
      targetId: doc.id,
      payloadDelta: { batchId: batch.id, fileName: batch.fileName },
    },
  });

  return { id: doc.id };
}