import { CONDITION_HANDLES, type Workflow, type WorkflowNode } from './workflow.schema.js';

/** Graph rules (design D3). Pure: no DB, no I/O. Input is a workflow already parsed by zod. */

export type GraphErrorCode =
  | 'START_COUNT'
  | 'START_HAS_INCOMING'
  | 'UNKNOWN_NODE'
  | 'DUPLICATE_ID'
  | 'CYCLE'
  | 'UNREACHABLE'
  | 'BAD_HANDLE';

export interface GraphError {
  code: GraphErrorCode;
  nodeId?: string;
  edgeId?: string;
  message: string;
}

export type Graph = Pick<Workflow, 'nodes' | 'edges'>;

const CONDITION_HANDLE_SET: ReadonlySet<string> = new Set(CONDITION_HANDLES);

/** Returns every broken rule (empty list = valid). Never stops at the first error. */
export function validateGraph(graph: Graph): GraphError[] {
  const errors: GraphError[] = [];
  const { nodes, edges } = graph;

  // DUPLICATE_ID — node ids and edge ids are separate namespaces (as in React Flow).
  const nodesById = new Map<string, WorkflowNode>();
  for (const node of nodes) {
    if (nodesById.has(node.id)) {
      errors.push({ code: 'DUPLICATE_ID', nodeId: node.id, message: `Duplicate node id "${node.id}"` });
    } else {
      nodesById.set(node.id, node);
    }
  }
  const edgeIds = new Set<string>();
  for (const edge of edges) {
    if (edgeIds.has(edge.id)) {
      errors.push({ code: 'DUPLICATE_ID', edgeId: edge.id, message: `Duplicate edge id "${edge.id}"` });
    }
    edgeIds.add(edge.id);
  }

  // START_COUNT — exactly one start node.
  const starts = [...nodesById.values()].filter((n) => n.type === 'start');
  if (starts.length === 0) {
    errors.push({ code: 'START_COUNT', message: 'The workflow needs exactly one Start node; found none' });
  } else if (starts.length > 1) {
    for (const start of starts) {
      errors.push({
        code: 'START_COUNT',
        nodeId: start.id,
        message: `The workflow needs exactly one Start node; found ${starts.length}`,
      });
    }
  }

  // UNKNOWN_NODE — edge endpoints must exist. Only edges with both ends known are used below.
  const knownEdges = edges.filter((edge) => {
    let known = true;
    for (const end of [edge.source, edge.target]) {
      if (!nodesById.has(end)) {
        known = false;
        errors.push({
          code: 'UNKNOWN_NODE',
          edgeId: edge.id,
          nodeId: end,
          message: `Edge "${edge.id}" points to missing node "${end}"`,
        });
      }
    }
    return known;
  });

  // START_HAS_INCOMING
  for (const edge of knownEdges) {
    if (nodesById.get(edge.target)?.type === 'start') {
      errors.push({
        code: 'START_HAS_INCOMING',
        edgeId: edge.id,
        nodeId: edge.target,
        message: `Start node "${edge.target}" cannot have an incoming edge`,
      });
    }
  }

  // BAD_HANDLE — condition edges need `yes` / `no`, at most one edge per handle; other edges no handle.
  const usedHandles = new Set<string>();
  for (const edge of knownEdges) {
    const source = nodesById.get(edge.source);
    if (source === undefined) continue;
    if (source.type === 'condition') {
      if (edge.sourceHandle === undefined || !CONDITION_HANDLE_SET.has(edge.sourceHandle)) {
        errors.push({
          code: 'BAD_HANDLE',
          edgeId: edge.id,
          nodeId: source.id,
          message: `Edge "${edge.id}" from condition "${source.id}" needs handle "yes" or "no"`,
        });
        continue;
      }
      const key = `${source.id}\u0000${edge.sourceHandle}`;
      if (usedHandles.has(key)) {
        errors.push({
          code: 'BAD_HANDLE',
          edgeId: edge.id,
          nodeId: source.id,
          message: `Condition "${source.id}" has more than one "${edge.sourceHandle}" edge`,
        });
      }
      usedHandles.add(key);
    } else if (edge.sourceHandle !== undefined) {
      errors.push({
        code: 'BAD_HANDLE',
        edgeId: edge.id,
        nodeId: source.id,
        message: `Edge "${edge.id}" from ${source.type} node "${source.id}" must not have a handle`,
      });
    }
  }

  const outgoing = buildOutgoing(nodesById.keys(), knownEdges);

  // CYCLE — one error per back edge found by DFS.
  for (const backEdge of findBackEdges(nodesById.keys(), outgoing)) {
    errors.push({
      code: 'CYCLE',
      edgeId: backEdge.edgeId,
      nodeId: backEdge.target,
      message: `Cycle: ${backEdge.path.join(' → ')}`,
    });
  }

  // UNREACHABLE — not reachable from Start (= unconnected). Skipped when there is no Start
  // (START_COUNT already reports it; otherwise every node would be flagged).
  if (starts.length > 0) {
    const reached = new Set<string>();
    const stack = starts.map((s) => s.id);
    while (stack.length > 0) {
      const id = stack.pop();
      if (id === undefined || reached.has(id)) continue;
      reached.add(id);
      for (const edge of outgoing.get(id) ?? []) stack.push(edge.target);
    }
    for (const id of nodesById.keys()) {
      if (!reached.has(id)) {
        errors.push({ code: 'UNREACHABLE', nodeId: id, message: `Node "${id}" is not reachable from Start` });
      }
    }
  }

  return errors;
}

/**
 * Node ids in execution order (Kahn's algorithm): Start first, a node only after all its parents.
 * Call it on a graph that passed `validateGraph`; throws if the graph has a cycle.
 */
export function topologicalOrder(graph: Graph): string[] {
  const nodeIds = [...new Set(graph.nodes.map((n) => n.id))];
  const known = new Set(nodeIds);
  const edges = graph.edges.filter((e) => known.has(e.source) && known.has(e.target));
  const outgoing = buildOutgoing(nodeIds, edges);

  const inDegree = new Map<string, number>(nodeIds.map((id) => [id, 0]));
  for (const edge of edges) inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);

  const startIds = new Set(graph.nodes.filter((n) => n.type === 'start').map((n) => n.id));
  const ready = nodeIds.filter((id) => inDegree.get(id) === 0);
  // Start nodes go first; the rest keep their order in the nodes array.
  ready.sort((a, b) => Number(startIds.has(b)) - Number(startIds.has(a)));

  const order: string[] = [];
  for (let i = 0; i < ready.length; i++) {
    const id = ready[i];
    if (id === undefined) break;
    order.push(id);
    for (const edge of outgoing.get(id) ?? []) {
      const left = (inDegree.get(edge.target) ?? 0) - 1;
      inDegree.set(edge.target, left);
      if (left === 0) ready.push(edge.target);
    }
  }

  if (order.length !== nodeIds.length) {
    throw new Error('topologicalOrder: graph has a cycle; run validateGraph first');
  }
  return order;
}

interface SimpleEdge {
  id: string;
  source: string;
  target: string;
}

function buildOutgoing(nodeIds: Iterable<string>, edges: readonly SimpleEdge[]): Map<string, SimpleEdge[]> {
  const outgoing = new Map<string, SimpleEdge[]>();
  for (const id of nodeIds) outgoing.set(id, []);
  for (const edge of edges) outgoing.get(edge.source)?.push(edge);
  return outgoing;
}

interface BackEdge {
  edgeId: string;
  target: string;
  path: string[];
}

/** Depth-first search; an edge to a node on the current path closes a cycle. */
function findBackEdges(nodeIds: Iterable<string>, outgoing: Map<string, SimpleEdge[]>): BackEdge[] {
  const finished = new Set<string>();
  const onPath = new Set<string>();
  const path: string[] = [];
  const result: BackEdge[] = [];

  function walk(id: string): void {
    path.push(id);
    onPath.add(id);
    for (const edge of outgoing.get(id) ?? []) {
      if (onPath.has(edge.target)) {
        result.push({
          edgeId: edge.id,
          target: edge.target,
          path: [...path.slice(path.indexOf(edge.target)), edge.target],
        });
      } else if (!finished.has(edge.target)) {
        walk(edge.target);
      }
    }
    path.pop();
    onPath.delete(id);
    finished.add(id);
  }

  for (const id of nodeIds) {
    if (!finished.has(id)) walk(id);
  }
  return result;
}
