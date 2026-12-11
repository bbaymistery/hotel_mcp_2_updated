import { z } from 'zod';
import { computeMetrics, sumRaw } from '../domain/metrics.js';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { ProviderError, type AdsProvider } from '../providers/ads.js';
import type { VideoProvider } from '../providers/video.js';
import {
  MAX_DAILY_BUDGET_CENTS,
  audienceDataSchema,
  conditionDataSchema,
  type ConditionHandle,
  type NodeType,
} from '../workflow/workflow.schema.js';
import { videoHandler } from './video-handler.js';

/** Node error codes stored in `node_runs.error_code` (and copied to the run when it fails). */
export type NodeErrorCode =
  | 'BUDGET_CAP_EXCEEDED'
  | 'PROVIDER_ERROR'
  | 'INVALID_NODE_DATA'
  | 'NO_AUDIENCE'
  | 'NOT_IMPLEMENTED'
  | 'INTERNAL'
  | 'SERVER_RESTART'
  /** The node was still WAITING when another node failed the run. */
  | 'RUN_FAILED'
  | 'VIDEO_FAILED'
  | 'VIDEO_TIMEOUT';

/** A node as read from a run's graph snapshot. `data` is checked by each handler, not trusted. */
export interface SnapshotNode {
  id: string;
  type: NodeType;
  data: unknown;
}

export interface RetryOptions {
  /** Total tries per provider call (3 = first try + 2 retries). */
  attempts: number;
  /** Wait before retry n is `backoffMs * n`. 0 in tests. */
  backoffMs: number;
}

export interface NodeContext {
  db: PrismaClient;
  runId: string;
  nodeRunId: string;
  node: SnapshotNode;
  ads: AdsProvider;
  video: VideoProvider;
  retry: RetryOptions;
  /** Days of metrics the campaign node reads from the ads provider. */
  metricsDays: number;
  /** Output of the nearest (by edge distance) upstream node of `type` that is `DONE`, if any. */
  upstreamOutput(type: NodeType): Prisma.JsonValue | undefined;
}

export type HandlerResult =
  | { status: 'DONE'; output: Prisma.InputJsonValue; attempt?: number }
  | { status: 'WAITING'; output?: Prisma.InputJsonValue; attempt?: number }
  | { status: 'FAILED'; errorCode: NodeErrorCode; attempt?: number };

export type NodeHandler = (ctx: NodeContext) => Promise<HandlerResult>;

function failed(errorCode: NodeErrorCode, attempt?: number): HandlerResult {
  return attempt === undefined ? { status: 'FAILED', errorCode } : { status: 'FAILED', errorCode, attempt };
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

type RetryResult<T> = { ok: true; value: T; attempts: number } | { ok: false; attempts: number };

/**
 * Calls a provider up to `retry.attempts` times. Only ProviderError is retried; any other error is a
 * bug and is rethrown (the engine turns it into INTERNAL).
 */
export async function withRetry<T>(retry: RetryOptions, call: () => Promise<T>): Promise<RetryResult<T>> {
  const total = Math.max(1, retry.attempts);
  for (let attempt = 1; attempt <= total; attempt++) {
    try {
      return { ok: true, value: await call(), attempts: attempt };
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      if (attempt < total) await sleep(retry.backoffMs * attempt);
    }
  }
  return { ok: false, attempts: total };
}

const startHandler: NodeHandler = async () => ({ status: 'DONE', output: {} });

/** Passes the audience on, so the campaign node downstream can use it. */
const audienceHandler: NodeHandler = async (ctx) => {
  const data = audienceDataSchema.safeParse(ctx.node.data);
  if (!data.success) return failed('INVALID_NODE_DATA');
  return { status: 'DONE', output: { ...data.data } };
};

/**
 * Lenient on purpose: a stored snapshot may hold a budget above today's cap (older graph, other
 * source). The cap is checked in code below, never trusted from the schema alone.
 */
const campaignRunDataSchema = z.object({
  name: z.string().min(1).max(100),
  dailyBudgetCents: z.number().int().positive(),
});

/**
 * Budget cap → ads provider (with retry) → `campaigns` row, always PAUSED → metrics (with retry).
 * Output: `{ campaignId, providerCampaignId, totals, cpaCents }`, CPA computed by domain/metrics.
 */
const campaignHandler: NodeHandler = async (ctx) => {
  const data = campaignRunDataSchema.safeParse(ctx.node.data);
  if (!data.success) return failed('INVALID_NODE_DATA');
  const { name, dailyBudgetCents } = data.data;
  // Checked before any provider call.
  if (dailyBudgetCents > MAX_DAILY_BUDGET_CENTS) return failed('BUDGET_CAP_EXCEEDED');

  const audience = audienceDataSchema.safeParse(ctx.upstreamOutput('audience'));
  if (!audience.success) return failed('NO_AUDIENCE');

  const created = await withRetry(ctx.retry, () =>
    ctx.ads.createCampaign({ name, dailyBudgetCents, audience: audience.data }),
  );
  if (!created.ok) return failed('PROVIDER_ERROR', created.attempts);

  // Recorded as soon as it exists at the provider, even if reading metrics fails later.
  const campaign = await ctx.db.campaign.create({
    data: {
      nodeRunId: ctx.nodeRunId,
      providerCampaignId: created.value.providerCampaignId,
      name,
      dailyBudgetCents,
      status: 'PAUSED', // Activating a campaign is a human decision.
    },
    select: { id: true },
  });

  const metrics = await withRetry(ctx.retry, () =>
    ctx.ads.getDailyMetrics(created.value.providerCampaignId, ctx.metricsDays),
  );
  const attempt = Math.max(created.attempts, metrics.attempts);
  if (!metrics.ok) return failed('PROVIDER_ERROR', attempt);

  const totals = sumRaw(metrics.value);
  return {
    status: 'DONE',
    attempt,
    output: {
      campaignId: campaign.id,
      providerCampaignId: created.value.providerCampaignId,
      totals: { ...totals },
      cpaCents: computeMetrics(totals).cpaCents,
    },
  };
};

const campaignOutputSchema = z.object({ cpaCents: z.number().int().nullable() });

/**
 * Compares the nearest upstream campaign's CPA with `maxCpaCents`. Known and ≤ limit → `yes`;
 * higher, `null` (no conversions) or no upstream campaign → `no`. The engine skips the other branch.
 */
const conditionHandler: NodeHandler = async (ctx) => {
  const data = conditionDataSchema.safeParse(ctx.node.data);
  if (!data.success) return failed('INVALID_NODE_DATA');
  const upstream = campaignOutputSchema.safeParse(ctx.upstreamOutput('campaign'));
  const cpaCents = upstream.success ? upstream.data.cpaCents : null;
  const branch: ConditionHandle = cpaCents !== null && cpaCents <= data.data.maxCpaCents ? 'yes' : 'no';
  return { status: 'DONE', output: { branch, cpaCents, maxCpaCents: data.data.maxCpaCents } };
};

export const nodeHandlers: Record<NodeType, NodeHandler> = {
  start: startHandler,
  audience: audienceHandler,
  video: videoHandler,
  campaign: campaignHandler,
  condition: conditionHandler,
};

const conditionOutputSchema = z.object({ branch: z.enum(['yes', 'no']) });

/** The handle a DONE condition node took, from its stored output. */
export function takenBranch(output: Prisma.JsonValue | undefined): ConditionHandle | undefined {
  const parsed = conditionOutputSchema.safeParse(output);
  return parsed.success ? parsed.data.branch : undefined;
}
