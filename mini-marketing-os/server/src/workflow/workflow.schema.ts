import { z } from 'zod';

/** Workflow JSON, version 1 (design D3). Field names follow React Flow. All objects are strict. */

export const MAX_NODES = 50;
export const MAX_EDGES = 100;
export const MIN_DAILY_BUDGET_CENTS = 100;
export const MAX_DAILY_BUDGET_CENTS = 100_000;

const idSchema = z.string().min(1).max(100);

const positionSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const startDataSchema = z.strictObject({});

export const audienceDataSchema = z
  .strictObject({
    country: z.string().regex(/^[A-Z]{2}$/, 'Country must be a 2-letter uppercase code'),
    ageMin: z.number().int().min(13).max(100),
    ageMax: z.number().int().min(13).max(100),
  })
  .refine((data) => data.ageMin <= data.ageMax, {
    message: 'ageMin must be less than or equal to ageMax',
    path: ['ageMax'],
  });

export const videoDataSchema = z.strictObject({
  prompt: z.string().min(1).max(500),
});

export const campaignDataSchema = z.strictObject({
  name: z.string().min(1).max(100),
  dailyBudgetCents: z.number().int().min(MIN_DAILY_BUDGET_CENTS).max(MAX_DAILY_BUDGET_CENTS),
});

export const conditionDataSchema = z.strictObject({
  maxCpaCents: z.number().int().positive(),
});

function nodeSchema<T extends string, D extends z.ZodType>(type: T, data: D) {
  return z.strictObject({
    id: idSchema,
    type: z.literal(type),
    position: positionSchema,
    data,
  });
}

export const workflowNodeSchema = z.discriminatedUnion('type', [
  nodeSchema('start', startDataSchema),
  nodeSchema('audience', audienceDataSchema),
  nodeSchema('video', videoDataSchema),
  nodeSchema('campaign', campaignDataSchema),
  nodeSchema('condition', conditionDataSchema),
]);

export const CONDITION_HANDLES = ['yes', 'no'] as const;

export const workflowEdgeSchema = z.strictObject({
  id: idSchema,
  source: idSchema,
  target: idSchema,
  /** Required on edges leaving a condition node (`yes` / `no`); graph rules check that. */
  sourceHandle: z.string().min(1).max(100).optional(),
});

export const workflowSchema = z.strictObject({
  version: z.literal(1),
  nodes: z.array(workflowNodeSchema).max(MAX_NODES),
  edges: z.array(workflowEdgeSchema).max(MAX_EDGES),
});

export type Workflow = z.infer<typeof workflowSchema>;
export type WorkflowNode = z.infer<typeof workflowNodeSchema>;
export type WorkflowEdge = z.infer<typeof workflowEdgeSchema>;
export type NodeType = WorkflowNode['type'];
export type ConditionHandle = (typeof CONDITION_HANDLES)[number];
export type AudienceData = z.infer<typeof audienceDataSchema>;
export type VideoData = z.infer<typeof videoDataSchema>;
export type CampaignData = z.infer<typeof campaignDataSchema>;
export type ConditionData = z.infer<typeof conditionDataSchema>;
