import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { Workflow } from '../../src/workflow/workflow.schema.js';
import { disconnectTestDb, getTestPrisma, resetDb } from '../helpers/test-db.js';

// Installs the test-database client as the app's singleton before any request (guarded: never DATABASE_URL).
const db = getTestPrisma();
const app = createApp();

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

/** Start → Audience → Video → Campaign → Condition with `yes` and `no` children (spec: valid graph). */
function validGraph(): Workflow {
  const position = { x: 0, y: 0 };
  return {
    version: 1,
    nodes: [
      { id: 'n1', type: 'start', position, data: {} },
      { id: 'n2', type: 'audience', position: { x: 10.5, y: -20 }, data: { country: 'AZ', ageMin: 18, ageMax: 35 } },
      { id: 'n3', type: 'video', position, data: { prompt: '15s product demo' } },
      { id: 'n4', type: 'campaign', position, data: { name: 'Test A', dailyBudgetCents: 5000 } },
      { id: 'n5', type: 'condition', position, data: { maxCpaCents: 2000 } },
      { id: 'n6', type: 'campaign', position, data: { name: 'Scale up', dailyBudgetCents: 10000 } },
      { id: 'n7', type: 'video', position, data: { prompt: 'New hook' } },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2' },
      { id: 'e2', source: 'n2', target: 'n3' },
      { id: 'e3', source: 'n3', target: 'n4' },
      { id: 'e4', source: 'n4', target: 'n5' },
      { id: 'e5', source: 'n5', target: 'n6', sourceHandle: 'yes' },
      { id: 'e6', source: 'n5', target: 'n7', sourceHandle: 'no' },
    ],
  };
}

/** Valid graph plus an edge n3 → n2, closing the cycle n2 → n3 → n2. */
function cyclicGraph(): Workflow {
  const graph = validGraph();
  graph.edges.push({ id: 'e-back', source: 'n3', target: 'n2' });
  return graph;
}

function graphWithBudget(dailyBudgetCents: number): Workflow {
  const graph = validGraph();
  graph.nodes = graph.nodes.map((node) =>
    node.id === 'n4' && node.type === 'campaign' ? { ...node, data: { ...node.data, dailyBudgetCents } } : node,
  );
  return graph;
}

async function createProject(): Promise<string> {
  const project = await db.project.create({ data: { name: 'Test project' } });
  return project.id;
}

// Open the first connection outside a transaction: on a slow database, connecting can take longer
// than Prisma's 2 s transaction maxWait, and resetDb() would then fail with "Unable to start a transaction".
beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
});

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await resetDb();
  await disconnectTestDb();
});

describe('POST /api/workflows/validate', () => {
  it('returns 200 { valid: true, errors: [] } for a valid graph', async () => {
    const res = await request(app).post('/api/workflows/validate').send(validGraph());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ valid: true, errors: [] });
  });

  it('returns 200 { valid: false } with UNREACHABLE for an unconnected node', async () => {
    const graph = validGraph();
    graph.nodes.push({ id: 'lonely', type: 'video', position: { x: 0, y: 0 }, data: { prompt: 'Alone' } });

    const res = await request(app).post('/api/workflows/validate').send(graph);
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(false);
    expect(res.body.errors).toEqual([expect.objectContaining({ code: 'UNREACHABLE', nodeId: 'lonely' })]);
  });

  it('returns 200 { valid: false } with CYCLE for a cycle', async () => {
    const res = await request(app).post('/api/workflows/validate').send(cyclicGraph());
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(false);
    expect(res.body.errors).toContainEqual(expect.objectContaining({ code: 'CYCLE' }));
  });

  it('returns 400 INVALID_INPUT for a body that is not a workflow', async () => {
    const res = await request(app).post('/api/workflows/validate').send({ nodes: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });
});

describe('POST /api/projects/:projectId/workflows', () => {
  it('saves a valid graph that loads back equal to the saved one', async () => {
    const projectId = await createProject();
    const graph = validGraph();

    const created = await request(app).post(`/api/projects/${projectId}/workflows`).send({ name: 'Flow', graph });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ projectId, name: 'Flow', graph });
    expect(typeof created.body.id).toBe('string');

    const loaded = await request(app).get(`/api/workflows/${created.body.id}`);
    expect(loaded.status).toBe(200);
    expect(loaded.body).toMatchObject({ id: created.body.id, projectId, name: 'Flow' });
    expect(loaded.body.graph).toEqual(graph);
  });

  it('rejects a graph with a cycle with 422 INVALID_WORKFLOW (CYCLE in details.errors) and stores nothing', async () => {
    const projectId = await createProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/workflows`)
      .send({ name: 'Loop', graph: cyclicGraph() });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_WORKFLOW');
    expect(res.body.error.details.errors).toContainEqual(expect.objectContaining({ code: 'CYCLE' }));
    expect(await db.workflow.count()).toBe(0);
  });

  it('rejects a daily budget of 500000 cents with 400 INVALID_INPUT and stores nothing', async () => {
    const projectId = await createProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/workflows`)
      .send({ name: 'Too rich', graph: graphWithBudget(500_000) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
    expect(res.body.error.details).toContainEqual(
      expect.objectContaining({ path: 'graph.nodes.3.data.dailyBudgetCents' }),
    );
    expect(await db.workflow.count()).toBe(0);
  });

  it('rejects an unknown node type with 400 INVALID_INPUT', async () => {
    const projectId = await createProject();
    const graph = { ...validGraph(), nodes: [{ id: 'x', type: 'email', position: { x: 0, y: 0 }, data: {} }] };

    const res = await request(app).post(`/api/projects/${projectId}/workflows`).send({ name: 'Email', graph });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it('rejects a missing name with 400 INVALID_INPUT', async () => {
    const projectId = await createProject();

    const res = await request(app).post(`/api/projects/${projectId}/workflows`).send({ graph: validGraph() });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it.each([UNKNOWN_ID, 'not-a-uuid'])('returns 404 NOT_FOUND for an unknown project (%s)', async (projectId) => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/workflows`)
      .send({ name: 'Orphan', graph: validGraph() });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(await db.workflow.count()).toBe(0);
  });
});

describe('GET /api/workflows/:id', () => {
  it.each([UNKNOWN_ID, 'not-a-uuid'])('returns 404 NOT_FOUND for an unknown id (%s)', async (id) => {
    const res = await request(app).get(`/api/workflows/${id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('PUT /api/workflows/:id', () => {
  async function createWorkflow(): Promise<string> {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/workflows`)
      .send({ name: 'Original', graph: validGraph() });
    expect(res.status).toBe(201);
    return res.body.id;
  }

  it('replaces name and graph; the next load returns the new graph', async () => {
    const id = await createWorkflow();
    const graph = graphWithBudget(7500);

    const res = await request(app).put(`/api/workflows/${id}`).send({ name: 'Renamed', graph });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, name: 'Renamed', graph });

    const loaded = await request(app).get(`/api/workflows/${id}`);
    expect(loaded.body.name).toBe('Renamed');
    expect(loaded.body.graph).toEqual(graph);
  });

  it('rejects a graph with a cycle with 422 INVALID_WORKFLOW and keeps the stored graph', async () => {
    const id = await createWorkflow();

    const res = await request(app).put(`/api/workflows/${id}`).send({ name: 'Loop', graph: cyclicGraph() });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_WORKFLOW');
    expect(res.body.error.details.errors).toContainEqual(expect.objectContaining({ code: 'CYCLE' }));

    const loaded = await request(app).get(`/api/workflows/${id}`);
    expect(loaded.body.name).toBe('Original');
    expect(loaded.body.graph).toEqual(validGraph());
  });

  it('rejects a daily budget of 500000 cents with 400 INVALID_INPUT', async () => {
    const id = await createWorkflow();

    const res = await request(app).put(`/api/workflows/${id}`).send({ name: 'Rich', graph: graphWithBudget(500_000) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it('returns 404 NOT_FOUND for an unknown id', async () => {
    const res = await request(app).put(`/api/workflows/${UNKNOWN_ID}`).send({ name: 'Ghost', graph: validGraph() });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
