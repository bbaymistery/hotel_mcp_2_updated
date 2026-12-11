import { Router } from 'express';
import { z } from 'zod';
import { AppError, ERROR_STATUS } from '../errors.js';
import { getRunEngine } from '../runs/run-engine.js';

// Mounted under /api in app.ts. Design D4, D7.
export const runsRouter: Router = Router();

/** A path id that is not a UUID cannot exist (ids are uuid columns), so it is a 404, not a 400. */
function parseId(value: unknown, what: 'Workflow' | 'Run'): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new AppError('NOT_FOUND', ERROR_STATUS.NOT_FOUND, `${what} not found`);
  return result.data;
}

// Answers at once; the run executes in the background. Poll GET /api/runs/:id for status.
runsRouter.post('/workflows/:id/runs', async (req, res) => {
  const workflowId = parseId(req.params.id, 'Workflow');
  res.status(202).json(await getRunEngine().startRun(workflowId));
});

runsRouter.get('/runs/:id', async (req, res) => {
  const runId = parseId(req.params.id, 'Run');
  res.status(200).json(await getRunEngine().getRun(runId));
});
