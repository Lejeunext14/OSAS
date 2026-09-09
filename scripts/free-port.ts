#!/usr/bin/env node
// Frees the API server port before startup so a stale process can't block it.
import { execSync } from 'node:child_process';

const PORT = Number(process.env.PORT) || 5000;

try {
  const pids = execSync(`lsof -ti tcp:${PORT} 2>/dev/null || true`, { encoding: 'utf8' })
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);

  if (pids.length > 0) {
    for (const pid of pids) {
      try {
        process.kill(Number(pid), 'SIGKILL');
        console.log(`Port ${PORT} held by PID ${pid} - killed stale process`);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ESRCH') console.error(`Could not kill PID ${pid}:`, e);
      }
    }
  }
} catch {
  // lsof unavailable — EADDRINUSE handler in index.ts covers it.
}