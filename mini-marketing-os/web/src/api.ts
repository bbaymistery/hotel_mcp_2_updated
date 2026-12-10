import type { Edge } from '@xyflow/react'
import { NODE_TYPES, type AppNode, type NodeType } from './nodes/types'

// Typed fetch helpers for the API in design D7. The server is the source of truth for graph rules:
// this file only converts shapes and narrows responses, it never checks the graph itself.

// ---------- Workflow JSON (design D3) ----------

export interface WorkflowGraph {
  version: 1
  nodes: AppNode[]
  edges: WorkflowEdge[]
}

export interface WorkflowEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string
}

/** One problem reported by the server, normalized for the side panel. */
export interface ServerProblem {
  code: string
  message: string
  nodeId?: string
  edgeId?: string
}

export interface SavedWorkflow {
  id: string
  name: string
  graph: WorkflowGraph
}

/** Editor state → D3 JSON. Drops React Flow's own fields (selected, measured, label, null handles…). */
export function toWorkflowGraph(nodes: AppNode[], edges: Edge[]): WorkflowGraph {
  return {
    version: 1,
    nodes: nodes.map(toWorkflowNode),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
    })),
  }
}

function toWorkflowNode(node: AppNode): AppNode {
  const position = { x: node.position.x, y: node.position.y }
  switch (node.type) {
    case 'start':
      return { id: node.id, type: node.type, position, data: {} }
    case 'audience': {
      const { country, ageMin, ageMax } = node.data
      return { id: node.id, type: node.type, position, data: { country, ageMin, ageMax } }
    }
    case 'video':
      return { id: node.id, type: node.type, position, data: { prompt: node.data.prompt } }
    case 'campaign': {
      const { name, dailyBudgetCents } = node.data
      return { id: node.id, type: node.type, position, data: { name, dailyBudgetCents } }
    }
    case 'condition':
      return { id: node.id, type: node.type, position, data: { maxCpaCents: node.data.maxCpaCents } }
  }
}

/** D3 edges → React Flow edges (the condition handle is shown as the edge label). */
export function toFlowEdges(edges: WorkflowEdge[]): Edge[] {
  return edges.map((e) => (e.sourceHandle ? { ...e, label: e.sourceHandle } : { ...e }))
}

// ---------- Errors ----------

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** Graph errors (422) or zod issues (400) mapped to problems; empty for other errors. */
  readonly problems: ServerProblem[]

  constructor(status: number, code: string, message: string, problems: ServerProblem[]) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.problems = problems
  }
}

// ---------- Endpoints ----------

export async function createProject(name: string): Promise<{ id: string }> {
  const body = await request('POST', '/api/projects', { name })
  return { id: readString(body, 'id') }
}

export async function validateWorkflow(
  graph: WorkflowGraph,
): Promise<{ valid: boolean; problems: ServerProblem[] }> {
  const body = await request('POST', '/api/workflows/validate', graph, graph)
  if (!isRecord(body) || typeof body.valid !== 'boolean' || !Array.isArray(body.errors)) {
    throw unexpected()
  }
  return { valid: body.valid, problems: body.errors.flatMap(toGraphProblem) }
}

export async function createWorkflow(
  projectId: string,
  name: string,
  graph: WorkflowGraph,
): Promise<SavedWorkflow> {
  const path = `/api/projects/${encodeURIComponent(projectId)}/workflows`
  return parseWorkflow(await request('POST', path, { name, graph }, graph))
}

export async function updateWorkflow(
  id: string,
  name: string,
  graph: WorkflowGraph,
): Promise<SavedWorkflow> {
  const path = `/api/workflows/${encodeURIComponent(id)}`
  return parseWorkflow(await request('PUT', path, { name, graph }, graph))
}

export async function getWorkflow(id: string): Promise<SavedWorkflow> {
  return parseWorkflow(await request('GET', `/api/workflows/${encodeURIComponent(id)}`))
}

// ---------- Internals ----------

/**
 * Sends a JSON request and returns the parsed body, or throws ApiError.
 * `sentGraph` lets zod paths like "graph.nodes.2.data.ageMin" be mapped back to a node id.
 */
async function request(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  payload?: unknown,
  sentGraph?: WorkflowGraph,
): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: payload === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the API server.', [])
  }

  const body: unknown = await res.json().catch(() => null)
  if (res.ok) return body

  const error = isRecord(body) && isRecord(body.error) ? body.error : null
  const code = error && typeof error.code === 'string' ? error.code : 'HTTP_ERROR'
  const message =
    error && typeof error.message === 'string' ? error.message : `Request failed (${res.status})`
  const details = error ? error.details : undefined
  throw new ApiError(res.status, code, message, detailsToProblems(details, sentGraph))
}

/**
 * 422: graph errors `{ code, message, nodeId?, edgeId? }`, either in `details.errors` (ticket 008)
 * or as the `details` array itself (design D7). 400: `details` = zod issues `{ path, message }`.
 */
function detailsToProblems(details: unknown, sentGraph?: WorkflowGraph): ServerProblem[] {
  if (isRecord(details) && Array.isArray(details.errors)) {
    return details.errors.flatMap(toGraphProblem)
  }
  if (Array.isArray(details)) {
    return details.flatMap((issue): ServerProblem[] => {
      if (!isRecord(issue) || typeof issue.message !== 'string') return []
      if (typeof issue.code === 'string' && issue.path === undefined) return toGraphProblem(issue)
      const path = typeof issue.path === 'string' ? issue.path : ''
      return [
        {
          code: 'INVALID_INPUT',
          message: path ? `${path}: ${issue.message}` : issue.message,
          ...elementAtPath(path, sentGraph),
        },
      ]
    })
  }
  return []
}

/** "nodes.2.data.ageMin" or "graph.edges.0.id" → the id of that node / edge in the sent graph. */
function elementAtPath(
  path: string,
  graph?: WorkflowGraph,
): { nodeId?: string; edgeId?: string } {
  if (!graph) return {}
  const match = /(?:^|\.)(nodes|edges)\.(\d+)(?:\.|$)/.exec(path)
  if (!match) return {}
  const index = Number(match[2])
  if (match[1] === 'nodes') {
    const node = graph.nodes[index]
    return node ? { nodeId: node.id } : {}
  }
  const edge = graph.edges[index]
  return edge ? { edgeId: edge.id } : {}
}

function toGraphProblem(value: unknown): ServerProblem[] {
  if (!isRecord(value) || typeof value.code !== 'string' || typeof value.message !== 'string') {
    return []
  }
  return [
    {
      code: value.code,
      message: value.message,
      ...(typeof value.nodeId === 'string' ? { nodeId: value.nodeId } : {}),
      ...(typeof value.edgeId === 'string' ? { edgeId: value.edgeId } : {}),
    },
  ]
}

function parseWorkflow(body: unknown): SavedWorkflow {
  if (!isRecord(body)) throw unexpected()
  const graph = parseGraph(body.graph)
  if (!graph) throw unexpected()
  return { id: readString(body, 'id'), name: readString(body, 'name'), graph }
}

/** Narrows a stored graph back into editor types. Returns null if the shape is not D3. */
function parseGraph(value: unknown): WorkflowGraph | null {
  if (!isRecord(value) || value.version !== 1) return null
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) return null

  const nodes: AppNode[] = []
  for (const raw of value.nodes) {
    const node = parseNode(raw)
    if (!node) return null
    nodes.push(node)
  }

  const edges: WorkflowEdge[] = []
  for (const raw of value.edges) {
    if (!isRecord(raw)) return null
    const { id, source, target, sourceHandle } = raw
    if (typeof id !== 'string' || typeof source !== 'string' || typeof target !== 'string') {
      return null
    }
    edges.push({
      id,
      source,
      target,
      ...(typeof sourceHandle === 'string' ? { sourceHandle } : {}),
    })
  }
  return { version: 1, nodes, edges }
}

function parseNode(raw: unknown): AppNode | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !isNodeType(raw.type)) return null
  const { id, type } = raw
  const pos = raw.position
  if (!isRecord(pos) || typeof pos.x !== 'number' || typeof pos.y !== 'number') return null
  const position = { x: pos.x, y: pos.y }
  const d = raw.data
  if (!isRecord(d)) return null

  switch (type) {
    case 'start':
      return { id, type, position, data: {} }
    case 'audience':
      if (typeof d.country !== 'string' || typeof d.ageMin !== 'number' || typeof d.ageMax !== 'number') {
        return null
      }
      return { id, type, position, data: { country: d.country, ageMin: d.ageMin, ageMax: d.ageMax } }
    case 'video':
      if (typeof d.prompt !== 'string') return null
      return { id, type, position, data: { prompt: d.prompt } }
    case 'campaign':
      if (typeof d.name !== 'string' || typeof d.dailyBudgetCents !== 'number') return null
      return { id, type, position, data: { name: d.name, dailyBudgetCents: d.dailyBudgetCents } }
    case 'condition':
      if (typeof d.maxCpaCents !== 'number') return null
      return { id, type, position, data: { maxCpaCents: d.maxCpaCents } }
  }
}

function isNodeType(value: unknown): value is NodeType {
  return NODE_TYPES.some((t) => t === value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(body: unknown, key: string): string {
  const value = isRecord(body) ? body[key] : undefined
  if (typeof value !== 'string') throw unexpected()
  return value
}

function unexpected(): ApiError {
  return new ApiError(0, 'BAD_RESPONSE', 'Unexpected response from the API server.', [])
}
