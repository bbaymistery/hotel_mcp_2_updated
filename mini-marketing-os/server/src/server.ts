import { resolve } from 'node:path';
import { createApp } from './app.js';
import { loadEnvFileIfExists, parsePort } from './config.js';

// server/.env (written by the user). Same path from src/ (tsx) and dist/ (build).
loadEnvFileIfExists(resolve(import.meta.dirname, '..', '.env'));

const port = parsePort(process.env.PORT);

createApp().listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
