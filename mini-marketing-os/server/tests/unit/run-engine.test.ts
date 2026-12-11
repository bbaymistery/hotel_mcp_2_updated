// DB test (needs TEST_DATABASE_URL). The test DB is slow (~300 ms per query): one reset per file, one
// shared workflow row, and each test creates only its own run.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FakeAdsProvider, type AdsProvider, type RawDailyMetrics } from '../../src/providers/ads.js';
import { FakeVideoProvider } from '../../src/providers/video.js';
import { RunEngine, type NodeRunDto, type RunDto } from '../../src/runs/run-engine.js';
import type { Workflow, WorkflowEdge, WorkflowNode } from '../../src/workflow/workflow.schema.js';
import { disconnectTestDb, getTestPrisma, resetDb } from '../helpers/test-db.js';

const db = getTestPrisma();
let workflowId = '';

const position = { x: 0, y: 0 };
const start: WorkflowNode = { id: 'start', type: 'start', position, data: {} };
const audience: WorkflowNode = {
  id: 'audience',
  type: 'audience',
  position,
  data: { country: 'AZ', ageMin: 18, ageMax: 35 },
};
function campaign(dailyBudgetCents = 5000): WorkflowNode {
  return { id: 'campaign', type: 'campaign', position, data: { name: 'Test A', dailyBudgetCents } };
}
function edge(source: string, target: string, sourceHandle?: 'yes' | 'no'): WorkflowEdge {
  const id = `${source}-${target}`;
  return sourceHandle === undefined ? { id, source, target } : { id, source, target, sourceHandle };
}

/** Start → Audience → Campaign. */
function linearGraph(dailyBudgetCents?: number): Workflow {
  return {
    version: 1,
    nodes: [start, audience, campaign(dailyBudgetCents)],
    edges: [edge('start', 'audience'), edge('audience', 'campaign')],
  };
}

/** Start → Audience → Campaign → Condition (max CPA 2000) → yes: `scale`, no: `retarget`. */
function branchingGraph(): Workflow {
  const graph = linearGraph();
  graph.nodes.push(
    { id: 'condition', type: 'condition', position, data: { maxCpaCents: 2000 } },
    { id: 'scale', type: 'audience', position, data: { country: 'TR', ageMin: 18, ageMax: 45 } },
    { id: 'retarget', type: 'audience', position, data: { country: 'GE', ageMin: 25, ageMax: 55 } },
  );
  graph.edges.push(
    edge('campaign', 'condition'),
    edge('condition', 'scale', 'yes'),
    edge('condition', 'retarget', 'no'),
  );
  return graph;
}

/** Ads provider with fixed totals (CPA = spend / conversions) that counts its calls. */
class FixedAdsProvider implements AdsProvider {
  createCalls = 0;

  constructor(private readonly totals: { spendCents: number; conversions: number }) {}

  async createCampaign(): Promise<{ providerCampaignId: string }> {
    this.createCalls++;
    return { providerCampaignId: `fixed_cmp_${this.createCalls}` };
  }

  async getDailyMetrics(): Promise<RawDailyMetrics[]> {
    return [{ day: 1, impressions: 10_000, clicks: 200, revenueCents: 0, ...this.totals }];
  }
}

function engineWith(ads: AdsProvider): RunEngine {
  return new RunEngine({ ads, video: new FakeVideoProvider(), retry: { backoffMs: 0 } });
}

async function runToEnd(engine: RunEngine, graph: Workflow): Promise<{ run: RunDto; node: (id: string) => NodeRunDto }> {
  const runId = await engine.createRun(workflowId, graph);
  await engine.execute(runId);
  await engine.whenIdle();
  return readRun(engine, runId);
}

async function readRun(engine: RunEngine, runId: string): Promise<{ run: RunDto; node: (id: string) => NodeRunDto }> {
  const run = await engine.getRun(runId);
  const node = (id: string): NodeRunDto => {
    const found = run.nodes.find((n) => n.nodeId === id);
    if (!found) throw new Error(`node ${id} not in run`);
    return found;
  };
  return { run, node };
}

function time(value: Date | null): number {
  if (value === null) throw new Error('expected a timestamp');
  return value.getTime();
}

beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
  await resetDb();
  const workflow = await db.workflow.create({
    data: { name: 'Engine test', graph: linearGraph(), project: { create: { name: 'Engine tests' } } },
    select: { id: true },
  });
  workflowId = workflow.id;
});

afterAll(async () => {
  await resetDb();
  await disconnectTestDb();
});

describe('RunEngine', () => {
  it('runs Start → Audience → Campaign: all DONE in order, run DONE', async () => {
    const { run, node } = await runToEnd(engineWith(new FakeAdsProvider()), linearGraph());

    expect(run.status).toBe('DONE');
    expect(run.finishedAt).not.toBeNull();
    expect(run.nodes.map((n) => [n.nodeId, n.status])).toEqual([
      ['start', 'DONE'],
      ['audience', 'DONE'],
      ['campaign', 'DONE'],
    ]);
    // Each node starts only after its parent finished.
    expect(time(node('audience').startedAt)).toBeGreaterThanOrEqual(time(node('start').finishedAt));
    expect(time(node('campaign').startedAt)).toBeGreaterThanOrEqual(time(node('audience').finishedAt));
    expect(node('campaign').output).toMatchObject({
      campaignId: expect.any(String),
      totals: expect.objectContaining({ spendCents: expect.any(Number), conversions: expect.any(Number) }),
    });
  });

  it('creates the campaign row PAUSED with the provider campaign id; output CPA = spend / conversions', async () => {
    const { node } = await runToEnd(engineWith(new FixedAdsProvider({ spendCents: 6000, conversions: 3 })), linearGraph());

    expect(node('campaign').output).toMatchObject({
      providerCampaignId: 'fixed_cmp_1',
      totals: { spendCents: 6000, conversions: 3 },
      cpaCents: 2000,
    });
    const campaigns = await db.campaign.findMany({ where: { providerCampaignId: 'fixed_cmp_1' } });
    expect(campaigns).toEqual([
      expect.objectContaining({ status: 'PAUSED', name: 'Test A', dailyBudgetCents: 5000 }),
    ]);
  });

  it('CPA 1500 with limit 2000: the yes child runs and the no child is SKIPPED', async () => {
    const { run, node } = await runToEnd(
      engineWith(new FixedAdsProvider({ spendCents: 6000, conversions: 4 })),
      branchingGraph(),
    );

    expect(node('condition').output).toEqual({ branch: 'yes', cpaCents: 1500, maxCpaCents: 2000 });
    expect(node('scale').status).toBe('DONE');
    expect(node('retarget').status).toBe('SKIPPED');
    expect(run.status).toBe('DONE');
  });

  it('CPA null (no conversions): the no child runs and the yes child is SKIPPED', async () => {
    const { run, node } = await runToEnd(
      engineWith(new FixedAdsProvider({ spendCents: 6000, conversions: 0 })),
      branchingGraph(),
    );

    expect(node('condition').output).toEqual({ branch: 'no', cpaCents: null, maxCpaCents: 2000 });
    expect(node('retarget').status).toBe('DONE');
    expect(node('scale').status).toBe('SKIPPED');
    expect(run.status).toBe('DONE');
  });

  it('join after a condition: the join node runs through the taken branch; nodes only behind the other branch are SKIPPED', async () => {
    // yes: scale → join, no: retarget → join and retarget → retargetOnly.
    const graph = branchingGraph();
    graph.nodes.push(
      { id: 'join', type: 'audience', position, data: { country: 'AZ', ageMin: 18, ageMax: 65 } },
      { id: 'retargetOnly', type: 'audience', position, data: { country: 'GE', ageMin: 30, ageMax: 40 } },
    );
    graph.edges.push(edge('scale', 'join'), edge('retarget', 'join'), edge('retarget', 'retargetOnly'));

    const { run, node } = await runToEnd(
      engineWith(new FixedAdsProvider({ spendCents: 6000, conversions: 4 })), // CPA 1500 → yes
      graph,
    );

    expect(node('scale').status).toBe('DONE');
    expect(node('retarget').status).toBe('SKIPPED');
    expect(node('retargetOnly').status).toBe('SKIPPED');
    expect(node('join').status).toBe('DONE');
    expect(time(node('join').startedAt)).toBeGreaterThanOrEqual(time(node('scale').finishedAt));
    expect(run.status).toBe('DONE');
  });

  it('ads provider failTimes 2: campaign DONE with attempt 3', async () => {
    const { run, node } = await runToEnd(engineWith(new FakeAdsProvider({ failTimes: 2 })), linearGraph());

    expect(node('campaign')).toMatchObject({ status: 'DONE', attempt: 3 });
    expect(run.status).toBe('DONE');
  });

  it('ads provider failTimes 3: campaign FAILED, run FAILED, later nodes SKIPPED', async () => {
    const { run, node } = await runToEnd(engineWith(new FakeAdsProvider({ failTimes: 3 })), branchingGraph());

    expect(node('campaign')).toMatchObject({ status: 'FAILED', attempt: 3, errorCode: 'PROVIDER_ERROR' });
    expect(run).toMatchObject({ status: 'FAILED', errorCode: 'PROVIDER_ERROR' });
    expect(['condition', 'scale', 'retarget'].map((id) => node(id).status)).toEqual(['SKIPPED', 'SKIPPED', 'SKIPPED']);
  });

  it('budget 200000 in a stored snapshot: node FAILED BUDGET_CAP_EXCEEDED and the provider is not called', async () => {
    const ads = new FixedAdsProvider({ spendCents: 6000, conversions: 3 });
    const { run, node } = await runToEnd(engineWith(ads), linearGraph(200_000));

    expect(node('campaign')).toMatchObject({ status: 'FAILED', errorCode: 'BUDGET_CAP_EXCEEDED' });
    expect(run).toMatchObject({ status: 'FAILED', errorCode: 'BUDGET_CAP_EXCEEDED' });
    expect(ads.createCalls).toBe(0);
  });

  it('resumeNode finishes a WAITING node and continues the run; a second resume changes nothing', async () => {
    const engine = engineWith(new FakeAdsProvider());
    const runId = await engine.createRun(workflowId, linearGraph());
    // State an async node leaves behind: start DONE, audience WAITING, run WAITING.
    await db.$transaction([
      db.nodeRun.updateMany({ where: { runId, nodeId: 'start' }, data: { status: 'DONE' } }),
      db.nodeRun.updateMany({ where: { runId, nodeId: 'audience' }, data: { status: 'WAITING' } }),
      db.workflowRun.update({ where: { id: runId }, data: { status: 'WAITING' } }),
    ]);

    const output = { country: 'AZ', ageMin: 18, ageMax: 35 };
    await expect(engine.resumeNode(runId, 'audience', { status: 'DONE', output })).resolves.toBe(true);
    await engine.whenIdle();
    await expect(engine.resumeNode(runId, 'audience', { status: 'DONE', output })).resolves.toBe(false);

    const { run, node } = await readRun(engine, runId);
    expect(node('audience')).toMatchObject({ status: 'DONE', output });
    expect(node('campaign').status).toBe('DONE');
    expect(run.status).toBe('DONE');
  });

  it('a failed run leaves no node unfinished: RUNNING → FAILED, WAITING sibling → FAILED RUN_FAILED, PENDING → SKIPPED', async () => {
    const engine = engineWith(new FakeAdsProvider());
    // start → video1 → campaign, start → video2, start → stuck.
    const graph: Workflow = {
      version: 1,
      nodes: [
        start,
        { id: 'video1', type: 'video', position, data: { prompt: 'Hook A' } },
        { id: 'video2', type: 'video', position, data: { prompt: 'Hook B' } },
        { id: 'stuck', type: 'audience', position, data: { country: 'AZ', ageMin: 18, ageMax: 35 } },
        campaign(),
      ],
      edges: [edge('start', 'video1'), edge('start', 'video2'), edge('start', 'stuck'), edge('video1', 'campaign')],
    };
    const runId = await engine.createRun(workflowId, graph);
    // Two async nodes out, and one node left RUNNING (as after an unexpected error mid-node).
    await db.$transaction([
      db.nodeRun.updateMany({ where: { runId, nodeId: 'start' }, data: { status: 'DONE' } }),
      db.nodeRun.updateMany({ where: { runId, nodeId: { in: ['video1', 'video2'] } }, data: { status: 'WAITING' } }),
      db.nodeRun.updateMany({ where: { runId, nodeId: 'stuck' }, data: { status: 'RUNNING' } }),
      db.workflowRun.update({ where: { id: runId }, data: { status: 'WAITING' } }),
    ]);

    await expect(engine.resumeNode(runId, 'video1', { status: 'FAILED', errorCode: 'VIDEO_FAILED' })).resolves.toBe(true);
    // A late result for the abandoned sibling changes nothing.
    await expect(engine.resumeNode(runId, 'video2', { status: 'DONE', output: {} })).resolves.toBe(false);

    const { run, node } = await readRun(engine, runId);
    expect(run).toMatchObject({ status: 'FAILED', errorCode: 'VIDEO_FAILED' });
    expect(node('video1')).toMatchObject({ status: 'FAILED', errorCode: 'VIDEO_FAILED' });
    expect(node('video2')).toMatchObject({ status: 'FAILED', errorCode: 'RUN_FAILED' });
    expect(node('stuck')).toMatchObject({ status: 'FAILED', errorCode: 'VIDEO_FAILED' });
    expect(node('campaign').status).toBe('SKIPPED');
  });

  it('markInterruptedRuns: a run left RUNNING becomes FAILED SERVER_RESTART', async () => {
    const engine = engineWith(new FakeAdsProvider());
    const runId = await engine.createRun(workflowId, linearGraph());
    await db.nodeRun.updateMany({ where: { runId, nodeId: 'start' }, data: { status: 'RUNNING' } });

    expect(await engine.markInterruptedRuns()).toBe(1);

    const { run, node } = await readRun(engine, runId);
    expect(run).toMatchObject({ status: 'FAILED', errorCode: 'SERVER_RESTART' });
    expect(node('start')).toMatchObject({ status: 'FAILED', errorCode: 'SERVER_RESTART' });
    expect(node('campaign').status).toBe('SKIPPED');
  });
});
