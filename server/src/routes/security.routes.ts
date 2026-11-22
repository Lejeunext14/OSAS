import { Router } from 'express';
import type { Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';

/**
 * Browser CSP violation reporting.
 *
 * `report-to` posts a JSON array of reports (Reporting API); the deprecated
 * `report-uri` posts a single `{"csp-report": {...}}` object. Both are accepted
 * and stored so admins can review them from Settings, and each is echoed to the
 * function logs for quick checks.
 */
export const securityRouter = Router();

const MAX_FIELD = 200;

function clip(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  return value.length > MAX_FIELD ? `${value.slice(0, MAX_FIELD)}…` : value;
}

function summarize(body: unknown): Record<string, string | undefined>[] {
  const reports: Record<string, string | undefined>[] = [];

  const push = (raw: Record<string, unknown>) => {
    reports.push({
      directive: clip(raw['effective-directive'] ?? raw['effectiveDirective']),
      blocked: clip(raw['blocked-uri'] ?? raw.blockedURL),
      document: clip(raw['document-uri'] ?? raw.documentURL),
      source: clip(raw['source-file'] ?? raw.sourceFile),
    });
  };

  const legacy = (body as { 'csp-report'?: Record<string, unknown> } | undefined)?.['csp-report'];
  if (legacy && typeof legacy === 'object') {
    push(legacy);
  } else if (Array.isArray(body)) {
    for (const entry of body) {
      if (entry && typeof entry === 'object' && 'body' in entry) {
        push((entry as { body: Record<string, unknown> }).body);
      }
    }
  }

  return reports;
}

securityRouter.post('/csp-report', async (req: Request, res: Response) => {
  const userAgent = clip(req.get('user-agent'));
  const reports = summarize(req.body);

  for (const report of reports) {
    console.warn('[csp-violation]', JSON.stringify(report));
  }

  if (reports.length > 0) {
    try {
      await prisma.cspViolation.createMany({
        data: reports.map((report) => ({
          directive: report.directive,
          blockedUri: report.blocked,
          documentUri: report.document,
          sourceFile: report.source,
          userAgent,
        })),
      });
    } catch (err) {
      // Reporting must never break the page experience for the reporter.
      console.error('[csp-violation] could not persist report', err);
    }
  }

  // Browsers ignore the response; 204 keeps the endpoint cheap.
  res.status(204).end();
});

securityRouter.get(
  '/csp-violations',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (_req: Request, res: Response) => {
    const [items, total] = await Promise.all([
      prisma.cspViolation.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
      prisma.cspViolation.count(),
    ]);
    res.json({ items, total });
  },
);
