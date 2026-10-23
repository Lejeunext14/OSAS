import { app } from './app.js';
import { syncTermsOnStartup } from './services/termScheduler.service.js';
import { initBackupScheduler } from './services/backup.service.js';

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`OMSCSync Backend API server running on http://localhost:${PORT}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use.`);
    console.error(`   Kill the stale process, e.g.:  lsof -ti :${PORT} | xargs kill -9`);
    console.error(`   Or use a different port:  PORT=${PORT + 1} npm run server`);
    process.exit(1);
  }
  throw err;
});

// Auto-sync academic terms on startup: advance the active term if it has
// ended. Failures are logged, never crash the server.
syncTermsOnStartup().then(({ advanced }) => {
  if (advanced.advanced) {
    console.log(
      `📆 Term scheduler: auto-advanced active term to ${advanced.activeTermId}` +
        (advanced.previousTermId ? ` (from ${advanced.previousTermId})` : '')
    );
  }
});

// Initialize automatic backup scheduler
initBackupScheduler();