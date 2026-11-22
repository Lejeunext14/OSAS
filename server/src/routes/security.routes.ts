import { Router } from 'express';
import type { Request, Response } from 'express';

/**
 * Browser CSP violation reporting.
 *
 * `report-to` posts a JSON array of reports (Reporting API); the deprecated
 * `report-uri` posts a single `{"csp-report": {...}}` object. Both are accepted
 * so enforcing-mode violations land in the Vercel function logs where they can
 * be searched without adding a write-heavy public table.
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

securityRouter.post('/csp-report', (req: Request, res: Response) => {
  for (const report of summarize(req.body)) {
    console.warn('[csp-violation]', JSON.stringify(report));
  }
  // Browsers ignore the response; 204 keeps the endpoint cheap.
  res.status(204).end();
});
