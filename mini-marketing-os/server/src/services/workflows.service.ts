import { getPrisma } from '../db/prisma.js';
import { AppError, ERROR_STATUS } from '../errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { validateGraph, type GraphError } from '../workflow/validate-graph.js';
import type { Workflow } from '../workflow/workflow.schema.js';

/** Workflow as returned by the API. `graph` is the stored JSON, exactly as saved. */
export interface WorkflowDto {
  id: string;
  projectId: string;
  name: string;
  graph: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}

export interface ValidationResult {
  valid: boolean;
  errors: GraphError[];
}

/** Graph rules only (input already parsed by zod). No DB. */
export function validateWorkflow(graph: Workflow): ValidationResult {
  const errors = validateGraph(graph);
  return { valid: errors.length === 0, errors };
}

/** Throws 422 INVALID_WORKFLOW with `details.errors` when the graph breaks a rule. */
function assertValidGraph(graph: Workflow): void {
  const errors = validateGraph(graph);
  if (errors.length > 0) {
    throw new AppError('INVALID_WORKFLOW', ERROR_STATUS.INVALID_WORKFLOW, 'The workflow graph is invalid', {
      errors,
    });
  }
}

function notFound(what: 'Project' | 'Workflow'): AppError {
  return new AppError('NOT_FOUND', ERROR_STATUS.NOT_FOUND, `${what} not found`);
}

const select = {
  id: true,
  projectId: true,
  name: true,
  graph: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Creates a workflow in a project. The graph is validated before anything is stored. */
export async function createWorkflow(projectId: string, name: string, graph: Workflow): Promise<WorkflowDto> {
  assertValidGraph(graph);
  const db = getPrisma();
  const project = await db.project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!project) throw notFound('Project');
  return db.workflow.create({ data: { projectId, name, graph }, select });
}

export async function getWorkflow(id: string): Promise<WorkflowDto> {
  const workflow = await getPrisma().workflow.findUnique({ where: { id }, select });
  if (!workflow) throw notFound('Workflow');
  return workflow;
}

/** Replaces name and graph. The graph is validated before anything is stored. */
export async function replaceWorkflow(id: string, name: string, graph: Workflow): Promise<WorkflowDto> {
  assertValidGraph(graph);
  const db = getPrisma();
  const existing = await db.workflow.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Workflow');
  return db.workflow.update({ where: { id }, data: { name, graph }, select });
}
