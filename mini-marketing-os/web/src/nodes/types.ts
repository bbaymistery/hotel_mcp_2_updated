import type { Node } from '@xyflow/react'

// Node data field names match design D3 (the server's strict zod schema), so the editor state can be
// sent almost unchanged. No extra fields: the server rejects unknown keys.
export type StartNodeType = Node<Record<string, never>, 'start'>
export type AudienceNodeType = Node<{ country: string; ageMin: number; ageMax: number }, 'audience'>
export type VideoNodeType = Node<{ prompt: string }, 'video'>
export type CampaignNodeType = Node<{ name: string; dailyBudgetCents: number }, 'campaign'>
export type ConditionNodeType = Node<{ maxCpaCents: number }, 'condition'>

export type AppNode =
  | StartNodeType
  | AudienceNodeType
  | VideoNodeType
  | CampaignNodeType
  | ConditionNodeType

export type NodeType = AppNode['type']

export const NODE_TYPES: readonly NodeType[] = ['start', 'audience', 'video', 'campaign', 'condition']

/** Integer cents → "$50.00". Display only. */
export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

/** Reads an <input type="number"> as an integer; empty / invalid → 0 (the server reports it). */
export function intFromInput(value: string): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : 0
}
