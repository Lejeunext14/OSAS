import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { authRouter } from './routes/auth.routes';
import { studentsRouter } from './routes/students.routes';
import { termsRouter } from './routes/terms.routes';
import { reportsRouter } from './routes/reports.routes';
import { calendarRouter } from './routes/calendar.routes';
import { organizationsRouter } from './routes/organizations.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: '*',
  credentials: true,
}));
app.use(express.json());

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/students', studentsRouter);
app.use('/api/v1/organizations', organizationsRouter);
app.use('/api/v1/terms', termsRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/calendar', calendarRouter);

// Healthcheck
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'omscsync-api', timestamp: new Date() });
});

app.listen(PORT, () => {
  console.log(`🚀 OMSCSync Backend API server running on http://localhost:${PORT}`);
});
