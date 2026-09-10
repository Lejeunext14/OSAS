/**
 * One-off backfill: publishes import history into the Organization Archive.
 *
 * Two sources are covered:
 *   1. import_batches with no attached ArchiveDocument (post-batch, pre-auto-publish).
 *   2. DATA_IMPORT_BATCH audit logs with no import_batch row at all (legacy imports
 *      made before import_batches existed, e.g. Book1.xlsx). A summary-only XLSX
 *      snapshot is stored since per-row data was never captured.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/backfill-publish-imports.ts
 */
import { prisma } from '../lib/prisma.js';
import { publishImportBatchToArchive } from '../services/importArchive.service.js';
import { buildImportBatchWorkbook } from '../services/reports.service.js';
import { storeArchiveDocument } from '../services/documentStorage.service.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function actorIdFor(batchActorId: string | undefined): Promise<string | undefined> {
  const id = batchActorId ?? (await prisma.user.findFirst({ where: { role: 'ADMIN' } }))?.id;
  return id ?? undefined;
}

async function main() {
  // --- Source 1: import_batches without a document ---
  const batches = await prisma.importBatch.findMany({
    where: { document: null },
    orderBy: { importedAt: 'asc' },
  });
  console.log(`[1/2] ${batches.length} import batch(es) missing an archive document.`);
  for (const batch of batches) {
    const actorId = await actorIdFor(batch.actorId ?? undefined);
    if (!actorId) {
      console.warn(`  ⚠ No actorId for batch ${batch.id} — skipping`);
      continue;
    }
    try {
      const { id: docId } = await publishImportBatchToArchive(batch, actorId);
      console.log(`  ✓ Batch "${batch.fileName}" → document ${docId}`);
    } catch (err) {
      console.error(`  ✗ Batch "${batch.fileName}" failed: ${(err as Error).message}`);
    }
  }

  // --- Source 2: legacy audit-log-only imports (Batch 0/2 case: no row data) ---
  const presentFileNames = new Set(
    (await prisma.importBatch.findMany({ select: { fileName: true } })).map((b) => b.fileName)
  );
  const legacyDocs = await prisma.archiveDocument.findMany({
    where: { category: 'Data Import', batchId: null },
    select: { originalName: true },
  });
  const legacyDocNames = new Set(legacyDocs.map((d) => d.originalName));

  const logs = await prisma.auditLog.findMany({
    where: { action: 'DATA_IMPORT_BATCH' },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`[2/2] ${logs.length} import audit log(s); scanning for legacy imports not yet archived.`);

  for (const log of logs) {
    const payload = (log.payloadDelta as Record<string, unknown>) || {};
    const fileName = String(payload.fileName || 'Spreadsheet Import');
    const baseName = fileName.replace(/\.(csv|txt|xlsx)$/i, '') || 'Data Import';
    const sameFilnameBatch = presentFileNames.has(fileName);
    const alreadyArchived = legacyDocNames.has(`${baseName}.xlsx`);
    if (sameFilnameBatch || alreadyArchived) continue;

    const actorId = await actorIdFor(log.actorId ?? undefined);
    if (!actorId) {
      console.warn(`  ⚠ No actorId for legacy import "${fileName}" — skipping`);
      continue;
    }

    const importedCount = Number(payload.importedCount || 0);
    const updatedCount = Number(payload.updatedCount || 0);
    const term = String(payload.term || 'Active Semester');

    try {
      const summaryOnly = await buildImportBatchWorkbook({
        fileName,
        term,
        rows: [],
        createdCount: importedCount,
        updatedCount: updatedCount,
      });
      const stored = await storeArchiveDocument(`${baseName}.xlsx`, Buffer.from(summaryOnly), XLSX_MIME);
      const doc = await prisma.archiveDocument.create({
        data: {
          uploadedById: actorId,
          originalName: stored.fileName || `${baseName}.xlsx`,
          storageUrl: stored.url,
          mimeType: XLSX_MIME,
          fileSize: Buffer.byteLength(summaryOnly),
          category: 'Data Import',
          description: `Imported student records (${importedCount} created, ${updatedCount} updated) for ${term}.`,
          status: 'PENDING',
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId,
          action: 'DOCUMENT_PUBLISH_IMPORT',
          targetEntity: 'ArchiveDocument',
          targetId: doc.id,
          payloadDelta: { fileName, legacy: true },
        },
      });
      console.log(`  ✓ Legacy import "${fileName}" → document ${doc.id}`);
    } catch (err) {
      console.error(`  ✗ Legacy import "${fileName}" failed: ${(err as Error).message}`);
    }
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());