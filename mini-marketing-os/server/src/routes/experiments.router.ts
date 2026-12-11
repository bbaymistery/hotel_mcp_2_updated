import { Router } from 'express';
import {
  createExperimentSchema,
  createProjectSchema,
  createVariantSchema,
  idParamsSchema,
  metricsBodySchema,
  metricsParamsSchema,
  projectIdParamsSchema,
} from '../schemas/experiments.schema.js';
import {
  createExperiment,
  createProject,
  createVariant,
  getExperiment,
  getExperimentReport,
  listProjects,
  upsertMetrics,
} from '../services/experiments.service.js';

// Projects, experiments, variants, daily metrics and the computed report (design D7).
// Mounted under /api in app.ts. Zod errors become 400 INVALID_INPUT in the error handler.
export const experimentsRouter: Router = Router();

experimentsRouter.post('/projects', async (req, res) => {
  const body = createProjectSchema.parse(req.body);
  res.status(201).json(await createProject(body));
});

experimentsRouter.get('/projects', async (_req, res) => {
  res.status(200).json(await listProjects());
});

experimentsRouter.post('/projects/:projectId/experiments', async (req, res) => {
  const { projectId } = projectIdParamsSchema.parse(req.params);
  const body = createExperimentSchema.parse(req.body);
  res.status(201).json(await createExperiment(projectId, body));
});

experimentsRouter.get('/experiments/:id', async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.status(200).json(await getExperiment(id));
});

experimentsRouter.post('/experiments/:id/variants', async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  const body = createVariantSchema.parse(req.body);
  res.status(201).json(await createVariant(id, body));
});

experimentsRouter.put('/variants/:id/metrics/:date', async (req, res) => {
  const { id, date } = metricsParamsSchema.parse(req.params);
  const body = metricsBodySchema.parse(req.body);
  res.status(200).json(await upsertMetrics(id, date, body));
});

experimentsRouter.get('/experiments/:id/report', async (req, res) => {
  const { id } = idParamsSchema.parse(req.params);
  res.status(200).json(await getExperimentReport(id));
});
