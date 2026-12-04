import type { Edge, Node } from '@xyflow/react'

// STEP 7: localStorage = a small key → text store inside the browser.
// It survives a page refresh. It can only hold TEXT, so we turn the
// workflow into JSON text when saving, and back into objects when loading.

const KEY = 'rf-playground:workflow'

export type Workflow = { nodes: Node[]; edges: Edge[] }

export function saveWorkflow(workflow: Workflow): void {
  localStorage.setItem(KEY, JSON.stringify(workflow))
}

// Returns the saved workflow, or null if nothing (valid) is saved.
export function loadWorkflow(): Workflow | null {
  const text = localStorage.getItem(KEY)
  if (text === null) return null // nothing saved yet

  // JSON.parse throws if the text is broken, so we catch that.
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }

  // The text could be anything (an old version, a hand edit), so we check
  // its shape before trusting it. In the real product: a zod schema.
  return isWorkflow(value) ? value : null
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isWorkflow(value: unknown): value is Workflow {
  if (!isObject(value)) return false
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) return false

  const nodesOk = value.nodes.every(
    (n: unknown) =>
      isObject(n) &&
      typeof n.id === 'string' &&
      isObject(n.position) &&
      typeof n.position.x === 'number' &&
      typeof n.position.y === 'number' &&
      isObject(n.data),
  )
  const edgesOk = value.edges.every(
    (e: unknown) =>
      isObject(e) &&
      typeof e.id === 'string' &&
      typeof e.source === 'string' &&
      typeof e.target === 'string',
  )
  return nodesOk && edgesOk
}
