import { app } from '../server/src/app.js';

// Vercel Functions entry. Vercel preserves the original request URL inside the
// function (rewrites only select the handler), so the Express app can keep its
// `/api/v1/*` route prefixes untouched. Do not call `app.listen()` here.
export default app;