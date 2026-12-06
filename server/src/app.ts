import express from 'express';
import cors from 'cors';
import type { CorsOptions } from 'cors';
import dotenv from 'dotenv';
import { authRouter } from './routes/auth.routes.js';
import { studentsRouter } from './routes/students.routes.js';
import { termsRouter } from './routes/terms.routes.js';
import { reportsRouter } from './routes/reports.routes.js';
import { calendarRouter } from './routes/calendar.routes.js';
import { organizationsRouter } from './routes/organizations.routes.js';
import { officesRouter } from './routes/offices.routes.js';
import { officeHoldsRouter } from './routes/officeHolds.routes.js';
import { dataIntegrationRouter } from './routes/dataIntegration.routes.js';
import { backupsRouter } from './routes/backups.routes.js';
import { violationsRouter } from './routes/violations.routes.js';
import { documentsRouter } from './routes/documents.routes.js';
import { settingsRouter } from './routes/settings.routes.js';
import { guidelinesRouter } from './routes/guidelines.routes.js';
import { securityRouter } from './routes/security.routes.js';
import { notificationsRouter } from './routes/notifications.routes.js';

dotenv.config();

export function resolveCorsOptions(env: NodeJS.ProcessEnv = process.env): CorsOptions {
  const origins = env.CORS_ORIGINS
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // Locked-down allowlist when CORS_ORIGINS is set; otherwise open to all origins (dev).
  return origins?.length ? { origin: origins, credentials: false } : { origin: '*', credentials: false };
}

export const app = express();

app.use(cors(resolveCorsOptions()));
app.use(express.json({ limit: '50mb' }));
// Browsers post CSP reports with their own content types and tiny bodies.
app.use(express.json({ type: ['application/csp-report', 'application/reports+json'], limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/students', studentsRouter);
app.use('/api/v1/organizations', organizationsRouter);
app.use('/api/v1/offices', officesRouter);
app.use('/api/v1/office-holds', officeHoldsRouter);
app.use('/api/v1/terms', termsRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/calendar', calendarRouter);
app.use('/api/v1/data-integration', dataIntegrationRouter);
app.use('/api/v1/backups', backupsRouter);
app.use('/api/v1/violations', violationsRouter);
app.use('/api/v1/documents', documentsRouter);
app.use('/api/v1/settings', settingsRouter);
app.use('/api/v1/guidelines', guidelinesRouter);
app.use('/api/v1/security', securityRouter);
app.use('/api/v1/notifications', notificationsRouter);

// Healthcheck
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'osas-api', timestamp: new Date() });
});