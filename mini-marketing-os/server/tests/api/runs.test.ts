import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { FakeAdsProvider, type AdsProvider } from '../../src/providers/ads.js';
import { FakeVideoProvider } from '../../src/providers/video.js';
import { RunEngine, setRunEngine } from '../../src/runs/run-engine.js';
import type { Workflow } from '../../src/workflow/workflow.schema.js';
import { disconnectTestDb, getTestPrisma, resetDb } from '../helpers/test-db.js';

// Installs the test-database client as the app's singleton before any request (guarded: never DATABASE_URL).
const db = getTestPrisma();
const app = createApp();

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

/** Start → Audience → Campaign. */
function linearGraph(campaignName = 'Original', dailyBudgetCents = 5000): Workflow {
  const position = { x: 0, y: 0 };
  return {
    version: 1,
    nodes: [
      { id: 'n1', type: 'start', position, data: {} },
      { id: 'n2', type: 'audience', position, data: { country: 'AZ', ageMin: 18, ageMax: 35 } },
      { id: 'n3', type: 'campaign', position, data: { name: campaignName, dailyBudgetCents } },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2' },
      { id: 'e2', source: 'n2', target: 'n3' },
    ],
  };
}

function useEngine(ads: AdsProvider): RunEngine {
  const engine = new RunEngine({ ads, video: new FakeVideoProvider(), retry: { backoffMs: 0 } });
  setRunEngine(engine);
  return engine;
}

/** One query: project + workflow. The graph is stored as given (no validation), like an old row. */
async function createWorkflow(graph: Workflow = linearGraph()): Promise<string> {
  const workflow = await db.workflow.create({
    data: { name: 'Flow', graph, project: { create: { name: 'Runs tests' } } },
    select: { id: true },
  });
  return workflow.id;
}

beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
  await resetDb();
});

afterAll(async () => {
  await resetDb();
  await disconnectTestDb();
});

describe('POST /api/workflows/:id/runs', () => {
  it('returns 202 { runId }; GET /api/runs/:id lists every node and the run ends DONE', async () => {
    const engine = useEngine(new FakeAdsProvider());
    const workflowId = await createWorkflow();

    const res = await request(app).post(`/api/workflows/${workflowId}/runs`);
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ runId: expect.any(String) });

    await engine.whenIdle();
    const run = await request(app).get(`/api/runs/${res.body.runId}`);
    expect(run.status).toBe(200);
    expect(run.body).toMatchObject({ id: res.body.runId, workflowId, status: 'DONE', errorCode: null });
    expect(run.body.nodes.map((n: { nodeId: string; status: string }) => [n.nodeId, n.status])).toEqual([
      ['n1', 'DONE'],
      ['n2', 'DONE'],
      ['n3', 'DONE'],
    ]);
  });

  it('uses its snapshot when the workflow is edited after the run started', async () => {
    // The provider holds the campaign node until the edit is saved, so the edit happens mid-run.
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const inner = new FakeAdsProvider();
    const engine = useEngine({
      createCampaign: async (input) => {
        await gate;
        return inner.createCampaign(input);
      },
      getDailyMetrics: (id, days) => inner.getDailyMetrics(id, days),
    });
    const workflowId = await createWorkflow();

    const started = await request(app).post(`/api/workflows/${workflowId}/runs`);
    expect(started.status).toBe(202);
    const edited = await request(app)
      .put(`/api/workflows/${workflowId}`)
      .send({ name: 'Flow', graph: linearGraph('Edited', 9000) });
    expect(edited.status).toBe(200);
    release();
    await engine.whenIdle();

    const run = await request(app).get(`/api/runs/${started.body.runId}`);
    expect(run.body.status).toBe('DONE');
    expect(run.body.graph).toEqual(linearGraph());
    const campaigns = await db.campaign.findMany({ select: { name: true, dailyBudgetCents: true, status: true } });
    expect(campaigns).toContainEqual({ name: 'Original', dailyBudgetCents: 5000, status: 'PAUSED' });
    expect(campaigns).not.toContainEqual(expect.objectContaining({ name: 'Edited' }));
  });

  it('returns 422 INVALID_WORKFLOW for a stored graph that breaks a graph rule, and starts nothing', async () => {
    useEngine(new FakeAdsProvider());
    const graph = linearGraph();
    graph.edges.push({ id: 'e-back', source: 'n3', target: 'n2' });
    const workflowId = await createWorkflow(graph);

    const res = await request(app).post(`/api/workflows/${workflowId}/runs`);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_WORKFLOW');
    expect(res.body.error.details.errors).toContainEqual(expect.objectContaining({ code: 'CYCLE' }));
    expect(await db.workflowRun.count({ where: { workflowId } })).toBe(0);
  });

  it.each([UNKNOWN_ID, 'not-a-uuid'])('returns 404 NOT_FOUND for an unknown workflow (%s)', async (id) => {
    const res = await request(app).post(`/api/workflows/${id}/runs`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('GET /api/runs/:id', () => {
  it.each([UNKNOWN_ID, 'not-a-uuid'])('returns 404 NOT_FOUND for an unknown run (%s)', async (id) => {
    const res = await request(app).get(`/api/runs/${id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
