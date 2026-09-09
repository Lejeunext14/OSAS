import express from 'express';
import cors from 'cors';
import type { CorsOptions } from 'cors';
import dotenv from 'dotenv';
import { authRouter } from './routes/auth.routes';
import { studentsRouter } from './routes/students.routes';
import { termsRouter } from './routes/terms.routes';
import { reportsRouter } from './routes/reports.routes';
import { calendarRouter } from './routes/calendar.routes';
import { organizationsRouter } from './routes/organizations.routes';
import { dataIntegrationRouter } from './routes/dataIntegration.routes';
import { backupsRouter } from './routes/backups.routes';
import { violationsRouter } from './routes/violations.routes';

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
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/students', studentsRouter);
app.use('/api/v1/organizations', organizationsRouter);
app.use('/api/v1/terms', termsRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/calendar', calendarRouter);
app.use('/api/v1/data-integration', dataIntegrationRouter);
app.use('/api/v1/backups', backupsRouter);
app.use('/api/v1/violations', violationsRouter);

// Healthcheck
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'omscsync-api', timestamp: new Date() });
});