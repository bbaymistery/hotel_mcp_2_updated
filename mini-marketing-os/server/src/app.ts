import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from './errors.js';
import { experimentsRouter } from './routes/experiments.router.js';
import { runsRouter } from './routes/runs.router.js';
import { webhooksRouter } from './routes/webhooks.router.js';
import { workflowsRouter } from './routes/workflows.router.js';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use('/api', experimentsRouter);
  app.use('/api', workflowsRouter);
  app.use('/api', runsRouter);
  app.use('/api', webhooksRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
