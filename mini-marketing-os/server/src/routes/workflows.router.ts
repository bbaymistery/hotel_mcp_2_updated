import { Router } from 'express';
import { z } from 'zod';
import { AppError, ERROR_STATUS } from '../errors.js';
import { createWorkflow, getWorkflow, replaceWorkflow, validateWorkflow } from '../services/workflows.service.js';
import { workflowSchema } from '../workflow/workflow.schema.js';

// Mounted under /api in app.ts. Design D7.
export const workflowsRouter: Router = Router();

/** Body of create and replace. Zod errors become 400 INVALID_INPUT in the error handler. */
const saveWorkflowBodySchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  graph: workflowSchema,
});

/** A path id that is not a UUID cannot exist (ids are uuid columns), so it is a 404, not a 400. */
function parseId(value: unknown, what: 'Project' | 'Workflow'): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new AppError('NOT_FOUND', ERROR_STATUS.NOT_FOUND, `${what} not found`);
  return result.data;
}

// Body = the graph itself. Graph-rule errors are a normal answer here: 200 { valid: false, errors }.
workflowsRouter.post('/workflows/validate', (req, res) => {
  const graph = workflowSchema.parse(req.body);
  res.status(200).json(validateWorkflow(graph));
});

workflowsRouter.post('/projects/:projectId/workflows', async (req, res) => {
  const projectId = parseId(req.params.projectId, 'Project');
  const { name, graph } = saveWorkflowBodySchema.parse(req.body);
  res.status(201).json(await createWorkflow(projectId, name, graph));
});

workflowsRouter.get('/workflows/:id', async (req, res) => {
  const id = parseId(req.params.id, 'Workflow');
  res.status(200).json(await getWorkflow(id));
});

workflowsRouter.put('/workflows/:id', async (req, res) => {
  const id = parseId(req.params.id, 'Workflow');
  const { name, graph } = saveWorkflowBodySchema.parse(req.body);
  res.status(200).json(await replaceWorkflow(id, name, graph));
});
