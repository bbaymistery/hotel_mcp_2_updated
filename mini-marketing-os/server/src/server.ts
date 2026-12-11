import { resolve } from 'node:path';
import { createApp } from './app.js';
import { loadEnvFileIfExists, parsePort } from './config.js';
import { getRunEngine } from './runs/run-engine.js';

// server/.env (written by the user). Same path from src/ (tsx) and dist/ (build).
loadEnvFileIfExists(resolve(import.meta.dirname, '..', '.env'));

const port = parsePort(process.env.PORT);

// Runs left RUNNING by a previous process cannot continue (in-process engine): mark them FAILED.
try {
  const interrupted = await getRunEngine().markInterruptedRuns();
  if (interrupted > 0) console.log(`Marked ${interrupted} interrupted run(s) FAILED (SERVER_RESTART)`);
} catch {
  console.error('Could not mark interrupted runs on startup');
}

createApp().listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
