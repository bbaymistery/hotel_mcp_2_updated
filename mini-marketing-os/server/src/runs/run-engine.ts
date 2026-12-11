import { z } from 'zod';
import { getPrisma } from '../db/prisma.js';
import { AppError, ERROR_STATUS } from '../errors.js';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { NodeStatus, RunStatus } from '../generated/prisma/enums.js';
import { FakeAdsProvider, type AdsProvider } from '../providers/ads.js';
import { FakeVideoProvider, type VideoProvider } from '../providers/video.js';
import { validateGraph } from '../workflow/validate-graph.js';
import { workflowSchema, type NodeType, type Workflow } from '../workflow/workflow.schema.js';
import {
  nodeHandlers,
  takenBranch,
  type HandlerResult,
  type NodeContext,
  type NodeErrorCode,
  type RetryOptions,
  type SnapshotNode,
} from './handlers.js';

/**
 * In-process run engine (design D4). One server process is assumed: work on one run is serialized
 * in memory, there is no job queue. Providers are injected, so tests use fakes.
 */

export const DEFAULT_RETRY: RetryOptions = { attempts: 3, backoffMs: 200 };
export const DEFAULT_METRICS_DAYS = 7;

export interface RunEngineOptions {
  ads: AdsProvider;
  video: VideoProvider;
  retry?: Partial<RetryOptions>;
  metricsDays?: number;
  /** Database client getter. Default: the app singleton (tests install the test DB client there). */
  db?: () => PrismaClient;
}

/** Result an async node reports later (e.g. the video webhook). */
export type ResumeResult =
  | { status: 'DONE'; output: Prisma.InputJsonValue }
  | { status: 'FAILED'; errorCode: NodeErrorCode };

export interface NodeRunDto {
  nodeId: string;
  nodeType: string;
  status: NodeStatus;
  attempt: number;
  output: Prisma.JsonValue;
  errorCode: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface RunDto {
  id: string;
  workflowId: string;
  status: RunStatus;
  errorCode: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  /** The graph the run executes (snapshot taken at start). */
  graph: Prisma.JsonValue;
  /** One entry per node, in the snapshot's node order. */
  nodes: NodeRunDto[];
}

const NODE_TYPES = ['start', 'audience', 'video', 'campaign', 'condition'] as const satisfies readonly NodeType[];

/** Lenient read of a stored snapshot: node data is checked by each handler, not here. */
const snapshotSchema = z.object({
  nodes: z.array(z.object({ id: z.string(), type: z.enum(NODE_TYPES), data: z.unknown() })),
  edges: z.array(
    z.object({ id: z.string(), source: z.string(), target: z.string(), sourceHandle: z.string().optional() }),
  ),
});

type SnapshotEdge = z.infer<typeof snapshotSchema>['edges'][number];

interface RunGraph {
  nodes: SnapshotNode[];
  nodesById: Map<string, SnapshotNode>;
  incoming: Map<string, SnapshotEdge[]>;
}

interface NodeState {
  nodeRunId: string;
  status: NodeStatus;
  output: Prisma.JsonValue;
}

type Readiness = 'run' | 'skip' | 'wait';

const ACTIVE_RUN: RunStatus[] = ['RUNNING', 'WAITING'];
const UNFINISHED_NODE: ReadonlySet<NodeStatus> = new Set<NodeStatus>(['PENDING', 'RUNNING', 'WAITING']);

function buildGraph(snapshot: z.infer<typeof snapshotSchema>): RunGraph {
  const nodesById = new Map(snapshot.nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, SnapshotEdge[]>();
  for (const edge of snapshot.edges) {
    const list = incoming.get(edge.target) ?? [];
    list.push(edge);
    incoming.set(edge.target, list);
  }
  return { nodes: snapshot.nodes, nodesById, incoming };
}

/**
 * A node runs when every parent has finished and at least one incoming edge is live. An edge is live
 * when its source is DONE and, for a condition source, the edge is on the handle it took. All
 * incoming edges dead (skipped parents, branch not taken) → SKIPPED.
 */
function readiness(nodeId: string, graph: RunGraph, states: Map<string, NodeState>): Readiness {
  const incoming = graph.incoming.get(nodeId) ?? [];
  if (incoming.length === 0) return 'run';
  let live = false;
  for (const edge of incoming) {
    const source = graph.nodesById.get(edge.source);
    const state = states.get(edge.source);
    if (!source || !state) continue;
    if (UNFINISHED_NODE.has(state.status)) return 'wait';
    if (state.status !== 'DONE') continue;
    if (source.type !== 'condition' || edge.sourceHandle === takenBranch(state.output)) live = true;
  }
  return live ? 'run' : 'skip';
}

/** Output of the nearest DONE upstream node of `type`, by edge distance (breadth-first, backwards). */
function nearestUpstreamOutput(
  fromId: string,
  type: NodeType,
  graph: RunGraph,
  states: Map<string, NodeState>,
): Prisma.JsonValue | undefined {
  const seen = new Set([fromId]);
  let frontier = [fromId];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const edge of graph.incoming.get(id) ?? []) {
        if (seen.has(edge.source)) continue;
        seen.add(edge.source);
        const state = states.get(edge.source);
        if (graph.nodesById.get(edge.source)?.type === type && state?.status === 'DONE') {
          return state.output ?? undefined;
        }
        next.push(edge.source);
      }
    }
    frontier = next;
  }
  return undefined;
}

function notFound(what: 'Workflow' | 'Run'): AppError {
  return new AppError('NOT_FOUND', ERROR_STATUS.NOT_FOUND, `${what} not found`);
}

export class RunEngine {
  private readonly ads: AdsProvider;
  private readonly video: VideoProvider;
  private readonly retry: RetryOptions;
  private readonly metricsDays: number;
  private readonly db: () => PrismaClient;
  /** Tail of the work queue per run: work on one run never overlaps. */
  private readonly chains = new Map<string, Promise<void>>();
  /** Background work started by this engine (see whenIdle). */
  private readonly inflight = new Set<Promise<void>>();

  constructor(options: RunEngineOptions) {
    this.ads = options.ads;
    this.video = options.video;
    this.retry = { ...DEFAULT_RETRY, ...options.retry };
    this.metricsDays = options.metricsDays ?? DEFAULT_METRICS_DAYS;
    this.db = options.db ?? getPrisma;
  }

  /**
   * Validates the stored workflow again, creates the run (snapshot + PENDING node runs) and starts
   * execution after the insert is committed. Never calls a provider before answering.
   */
  async startRun(workflowId: string): Promise<{ runId: string }> {
    const workflow = await this.db().workflow.findUnique({ where: { id: workflowId }, select: { graph: true } });
    if (!workflow) throw notFound('Workflow');

    const parsed = workflowSchema.safeParse(workflow.graph);
    if (!parsed.success) {
      throw new AppError('INVALID_WORKFLOW', ERROR_STATUS.INVALID_WORKFLOW, 'The stored workflow graph is invalid');
    }
    const errors = validateGraph(parsed.data);
    if (errors.length > 0) {
      throw new AppError('INVALID_WORKFLOW', ERROR_STATUS.INVALID_WORKFLOW, 'The workflow graph is invalid', {
        errors,
      });
    }

    const runId = await this.createRun(workflowId, parsed.data);
    this.schedule(runId);
    return { runId };
  }

  /**
   * Inserts the run with its graph snapshot and one PENDING node run per node. One nested create:
   * Prisma runs it in a single transaction. Does not start execution (see startRun / execute).
   */
  async createRun(workflowId: string, graph: Workflow): Promise<string> {
    const run = await this.db().workflowRun.create({
      data: {
        workflowId,
        graphSnapshot: graph,
        status: 'RUNNING',
        nodeRuns: {
          createMany: {
            data: graph.nodes.map((node) => ({ nodeId: node.id, nodeType: node.type, status: 'PENDING' })),
          },
        },
      },
      select: { id: true },
    });
    return run.id;
  }

  /** Runs every node that can run now. Resolves when the run is DONE, FAILED or WAITING. */
  execute(runId: string): Promise<void> {
    return this.serial(runId, async () => {
      try {
        await this.runPass(runId);
      } catch (err) {
        console.error('Run engine: execution failed', err);
        await this.failRun(runId, 'INTERNAL').catch(() => undefined);
      }
    });
  }

  /**
   * Finishes a WAITING node (async result, e.g. video webhook) and continues the run in the
   * background. Returns false, with no change, if the node is not WAITING or the run is finished.
   */
  resumeNode(runId: string, nodeId: string, result: ResumeResult): Promise<boolean> {
    return this.serial(runId, async () => {
      const db = this.db();
      const finishedAt = new Date();
      const data: Prisma.NodeRunUpdateManyMutationInput =
        result.status === 'DONE'
          ? { status: 'DONE', output: result.output, finishedAt }
          : { status: 'FAILED', errorCode: result.errorCode, finishedAt };
      // Conditional update: a second delivery of the same result finds the node no longer WAITING.
      const { count } = await db.nodeRun.updateMany({
        where: { runId, nodeId, status: 'WAITING', run: { status: { in: ACTIVE_RUN } } },
        data,
      });
      if (count === 0) return false;

      if (result.status === 'FAILED') {
        await this.failRun(runId, result.errorCode);
      } else {
        await db.workflowRun.update({ where: { id: runId }, data: { status: 'RUNNING' } });
        this.schedule(runId);
      }
      return true;
    });
  }

  /** On server start: runs left RUNNING (lost with the old process) → FAILED SERVER_RESTART. */
  async markInterruptedRuns(): Promise<number> {
    const db = this.db();
    const finishedAt = new Date();
    const interrupted = { run: { status: 'RUNNING' } } as const;
    const [, , runs] = await db.$transaction([
      db.nodeRun.updateMany({
        where: { ...interrupted, status: 'RUNNING' },
        data: { status: 'FAILED', errorCode: 'SERVER_RESTART', finishedAt },
      }),
      db.nodeRun.updateMany({ where: { ...interrupted, status: 'PENDING' }, data: { status: 'SKIPPED' } }),
      db.workflowRun.updateMany({
        where: { status: 'RUNNING' },
        data: { status: 'FAILED', errorCode: 'SERVER_RESTART', finishedAt },
      }),
    ]);
    return runs.count;
  }

  /** The run and every node's status, in snapshot node order. 404 if unknown. */
  async getRun(runId: string): Promise<RunDto> {
    const run = await this.db().workflowRun.findUnique({
      where: { id: runId },
      select: {
        id: true,
        workflowId: true,
        status: true,
        errorCode: true,
        startedAt: true,
        finishedAt: true,
        graphSnapshot: true,
        nodeRuns: {
          select: {
            nodeId: true,
            nodeType: true,
            status: true,
            attempt: true,
            output: true,
            errorCode: true,
            startedAt: true,
            finishedAt: true,
          },
        },
      },
    });
    if (!run) throw notFound('Run');

    const snapshot = snapshotSchema.safeParse(run.graphSnapshot);
    const order = new Map((snapshot.success ? snapshot.data.nodes : []).map((node, index) => [node.id, index]));
    const position = (nodeId: string): number => order.get(nodeId) ?? Number.MAX_SAFE_INTEGER;
    const nodes = [...run.nodeRuns].sort((a, b) => position(a.nodeId) - position(b.nodeId));

    const { graphSnapshot, nodeRuns: _nodeRuns, ...rest } = run;
    return { ...rest, graph: graphSnapshot, nodes };
  }

  /** Tests: resolves once all background work started by this engine has finished. */
  async whenIdle(): Promise<void> {
    while (this.inflight.size > 0) {
      await Promise.allSettled([...this.inflight]);
    }
  }

  /** Starts execution on the next turn of the event loop (after the response / commit). */
  private schedule(runId: string): void {
    const work = new Promise<void>((resolve) => setImmediate(resolve)).then(() => this.execute(runId));
    const tracked = work.finally(() => {
      this.inflight.delete(tracked);
    });
    this.inflight.add(tracked);
  }

  private serial<T>(runId: string, work: () => Promise<T>): Promise<T> {
    const previous = this.chains.get(runId) ?? Promise.resolve();
    const result = previous.then(work);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.chains.set(runId, tail);
    void tail.then(() => {
      if (this.chains.get(runId) === tail) this.chains.delete(runId);
    });
    return result;
  }

  private async runPass(runId: string): Promise<void> {
    const db = this.db();
    const run = await db.workflowRun.findUnique({
      where: { id: runId },
      select: {
        status: true,
        graphSnapshot: true,
        nodeRuns: { select: { id: true, nodeId: true, status: true, output: true } },
      },
    });
    if (!run || !ACTIVE_RUN.includes(run.status)) return;

    const snapshot = snapshotSchema.safeParse(run.graphSnapshot);
    if (!snapshot.success) {
      await this.failRun(runId, 'INTERNAL');
      return;
    }
    const graph = buildGraph(snapshot.data);
    const states = new Map<string, NodeState>(
      run.nodeRuns.map((n) => [n.nodeId, { nodeRunId: n.id, status: n.status, output: n.output }]),
    );

    // Skips are written in one batch, before the next node runs and at the end.
    const skipped: string[] = [];
    const flushSkips = async (): Promise<void> => {
      if (skipped.length === 0) return;
      const ids = skipped.splice(0);
      await db.nodeRun.updateMany({ where: { id: { in: ids }, status: 'PENDING' }, data: { status: 'SKIPPED' } });
    };

    // Topological execution: repeat until no PENDING node can move. A node only moves once all its
    // parents have finished, so nodes run in a topological order of the snapshot.
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const node of graph.nodes) {
        const state = states.get(node.id);
        if (!state || state.status !== 'PENDING') continue;
        const ready = readiness(node.id, graph, states);
        if (ready === 'wait') continue;
        progressed = true;
        if (ready === 'skip') {
          state.status = 'SKIPPED';
          skipped.push(state.nodeRunId);
          continue;
        }
        await flushSkips();
        const result = await this.runNode(runId, node, state, graph, states);
        if (result.status === 'FAILED') {
          await this.failRun(runId, result.errorCode);
          return;
        }
      }
    }
    const finalStates = [...states.values()];
    if (finalStates.some((s) => s.status === 'WAITING')) {
      await flushSkips();
      if (run.status !== 'WAITING') {
        await db.workflowRun.update({ where: { id: runId }, data: { status: 'WAITING' } });
      }
      return;
    }
    // Nothing waits, so anything still PENDING can never run (not reachable in the snapshot).
    for (const state of finalStates) {
      if (state.status === 'PENDING') skipped.push(state.nodeRunId);
    }
    await flushSkips();
    await db.workflowRun.update({ where: { id: runId }, data: { status: 'DONE', finishedAt: new Date() } });
  }

  /** PENDING → RUNNING → DONE / WAITING / FAILED for one node. Handler errors become INTERNAL. */
  private async runNode(
    runId: string,
    node: SnapshotNode,
    state: NodeState,
    graph: RunGraph,
    states: Map<string, NodeState>,
  ): Promise<HandlerResult> {
    const db = this.db();
    await db.nodeRun.update({
      where: { id: state.nodeRunId },
      data: { status: 'RUNNING', attempt: 1, startedAt: new Date() },
    });
    state.status = 'RUNNING';

    const ctx: NodeContext = {
      db,
      runId,
      nodeRunId: state.nodeRunId,
      node,
      ads: this.ads,
      video: this.video,
      retry: this.retry,
      metricsDays: this.metricsDays,
      upstreamOutput: (type) => nearestUpstreamOutput(node.id, type, graph, states),
    };

    let result: HandlerResult;
    try {
      result = await nodeHandlers[node.type](ctx);
    } catch (err) {
      console.error(`Run engine: ${node.type} handler failed`, err);
      result = { status: 'FAILED', errorCode: 'INTERNAL' };
    }

    const attempt = result.attempt ?? 1;
    const data: Prisma.NodeRunUpdateInput =
      result.status === 'DONE'
        ? { status: 'DONE', attempt, output: result.output, finishedAt: new Date() }
        : result.status === 'WAITING'
          ? { status: 'WAITING', attempt, ...(result.output === undefined ? {} : { output: result.output }) }
          : { status: 'FAILED', attempt, errorCode: result.errorCode, finishedAt: new Date() };
    const saved = await db.nodeRun.update({ where: { id: state.nodeRunId }, data, select: { output: true } });
    state.status = result.status;
    state.output = saved.output;
    return result;
  }

  /**
   * Run FAILED with the node's error code. No node is left unfinished:
   * - RUNNING (only after an unexpected error mid-node) → FAILED with the same code;
   * - WAITING (an async sibling still out) → FAILED RUN_FAILED, so a late result is ignored;
   * - PENDING (never started) → SKIPPED.
   */
  private async failRun(runId: string, errorCode: NodeErrorCode): Promise<void> {
    const db = this.db();
    const finishedAt = new Date();
    await db.$transaction([
      db.nodeRun.updateMany({ where: { runId, status: 'RUNNING' }, data: { status: 'FAILED', errorCode, finishedAt } }),
      db.nodeRun.updateMany({
        where: { runId, status: 'WAITING' },
        data: { status: 'FAILED', errorCode: 'RUN_FAILED', finishedAt },
      }),
      db.nodeRun.updateMany({ where: { runId, status: 'PENDING' }, data: { status: 'SKIPPED' } }),
      db.workflowRun.update({ where: { id: runId }, data: { status: 'FAILED', errorCode, finishedAt } }),
    ]);
  }
}

let defaultEngine: RunEngine | undefined;

/** The app's engine (fake providers). Created on first use. */
export function getRunEngine(): RunEngine {
  defaultEngine ??= new RunEngine({ ads: new FakeAdsProvider(), video: new FakeVideoProvider() });
  return defaultEngine;
}

/** Tests only: replaces the app's engine (e.g. fake providers with failTimes, backoff 0). */
export function setRunEngine(engine: RunEngine): void {
  defaultEngine = engine;
}
