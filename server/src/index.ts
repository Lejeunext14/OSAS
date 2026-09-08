import { app } from './app';
import { syncTermsOnStartup } from './services/termScheduler.service';

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 OMSCSync Backend API server running on http://localhost:${PORT}`);
});

// Auto-sync academic terms on startup: generate upcoming terms and advance
// the active term if it has ended. Failures are logged, never crash the server.
syncTermsOnStartup().then(({ suggested, advanced }) => {
  if (suggested > 0) console.log(`📆 Term scheduler: generated ${suggested} upcoming term(s)`);
  if (advanced.advanced) {
    console.log(
      `📆 Term scheduler: auto-advanced active term to ${advanced.activeTermId}` +
        (advanced.previousTermId ? ` (from ${advanced.previousTermId})` : '')
    );
  }
});