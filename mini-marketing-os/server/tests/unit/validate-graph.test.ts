import { describe, expect, it } from 'vitest';
import { topologicalOrder, validateGraph, type Graph } from '../../src/workflow/validate-graph.js';
import type { WorkflowEdge, WorkflowNode } from '../../src/workflow/workflow.schema.js';

const pos = { x: 0, y: 0 };

const start = (id: string): WorkflowNode => ({ id, type: 'start', position: pos, data: {} });
const audience = (id: string): WorkflowNode => ({
  id,
  type: 'audience',
  position: pos,
  data: { country: 'AZ', ageMin: 18, ageMax: 35 },
});
const video = (id: string): WorkflowNode => ({ id, type: 'video', position: pos, data: { prompt: 'demo' } });
const campaign = (id: string): WorkflowNode => ({
  id,
  type: 'campaign',
  position: pos,
  data: { name: 'Test', dailyBudgetCents: 5000 },
});
const condition = (id: string): WorkflowNode => ({ id, type: 'condition', position: pos, data: { maxCpaCents: 2000 } });
const edge = (id: string, source: string, target: string, sourceHandle?: string): WorkflowEdge =>
  sourceHandle === undefined ? { id, source, target } : { id, source, target, sourceHandle };

/** Start → Audience → Video → Campaign → Condition, with `yes` and `no` children. */
function validGraph(): Graph {
  return {
    nodes: [
      start('s'),
      audience('a'),
      video('v'),
      campaign('c'),
      condition('k'),
      campaign('yesChild'),
      video('noChild'),
    ],
    edges: [
      edge('e1', 's', 'a'),
      edge('e2', 'a', 'v'),
      edge('e3', 'v', 'c'),
      edge('e4', 'c', 'k'),
      edge('e5', 'k', 'yesChild', 'yes'),
      edge('e6', 'k', 'noChild', 'no'),
    ],
  };
}

const codes = (graph: Graph) => validateGraph(graph).map((e) => e.code);

describe('validateGraph', () => {
  it('returns no errors for Start → Audience → Video → Campaign → Condition (yes/no)', () => {
    expect(validateGraph(validGraph())).toEqual([]);
  });

  it('returns CYCLE for A → B → A', () => {
    const graph: Graph = {
      nodes: [start('s'), video('A'), video('B')],
      edges: [edge('e1', 's', 'A'), edge('e2', 'A', 'B'), edge('e3', 'B', 'A')],
    };
    const errors = validateGraph(graph);
    expect(errors).toEqual([expect.objectContaining({ code: 'CYCLE', edgeId: 'e3', nodeId: 'A' })]);
  });

  it('returns UNREACHABLE naming a node with no edges', () => {
    const graph = validGraph();
    graph.nodes.push(video('lonely'));
    expect(validateGraph(graph)).toEqual([expect.objectContaining({ code: 'UNREACHABLE', nodeId: 'lonely' })]);
  });

  it('returns START_COUNT for two Start nodes', () => {
    const graph = validGraph();
    graph.nodes.push(start('s2'));
    graph.edges.push(edge('e7', 's2', 'a'));
    const errors = validateGraph(graph).filter((e) => e.code === 'START_COUNT');
    expect(errors.map((e) => e.nodeId)).toEqual(['s', 's2']);
  });

  it('returns START_COUNT when there is no Start node (and does not flag every node UNREACHABLE)', () => {
    const graph: Graph = { nodes: [video('v')], edges: [] };
    expect(codes(graph)).toEqual(['START_COUNT']);
  });

  it('returns START_HAS_INCOMING for an edge into Start', () => {
    const graph = validGraph();
    graph.edges.push(edge('back', 'a', 's'));
    expect(validateGraph(graph)).toContainEqual(
      expect.objectContaining({ code: 'START_HAS_INCOMING', edgeId: 'back', nodeId: 's' }),
    );
  });

  it('returns UNKNOWN_NODE for an edge to a missing node', () => {
    const graph = validGraph();
    graph.edges.push(edge('ghost', 'a', 'missing'));
    expect(validateGraph(graph)).toEqual([
      expect.objectContaining({ code: 'UNKNOWN_NODE', edgeId: 'ghost', nodeId: 'missing' }),
    ]);
  });

  it('returns DUPLICATE_ID for repeated node and edge ids', () => {
    const graph = validGraph();
    graph.nodes.push(video('v'));
    graph.edges.push(edge('e1', 's', 'a'));
    const errors = validateGraph(graph).filter((e) => e.code === 'DUPLICATE_ID');
    expect(errors).toEqual([
      expect.objectContaining({ nodeId: 'v' }),
      expect.objectContaining({ edgeId: 'e1' }),
    ]);
  });

  it('reports a repeated Start id only as DUPLICATE_ID, not also as START_COUNT', () => {
    const graph = validGraph();
    graph.nodes.push(start('s'));
    expect(validateGraph(graph)).toEqual([expect.objectContaining({ code: 'DUPLICATE_ID', nodeId: 's' })]);
  });

  describe('BAD_HANDLE', () => {
    it('flags a condition edge without handle', () => {
      const graph = validGraph();
      graph.nodes.push(video('extra'));
      graph.edges.push(edge('nohandle', 'k', 'extra'));
      expect(validateGraph(graph)).toEqual([
        expect.objectContaining({ code: 'BAD_HANDLE', edgeId: 'nohandle', nodeId: 'k' }),
      ]);
    });

    it('flags two `yes` edges from one condition', () => {
      const graph = validGraph();
      graph.nodes.push(video('extra'));
      graph.edges.push(edge('yes2', 'k', 'extra', 'yes'));
      expect(validateGraph(graph)).toEqual([
        expect.objectContaining({ code: 'BAD_HANDLE', edgeId: 'yes2', nodeId: 'k' }),
      ]);
    });

    it('flags a condition handle other than yes / no', () => {
      const graph = validGraph();
      graph.nodes.push(video('extra'));
      graph.edges.push(edge('maybe', 'k', 'extra', 'maybe'));
      expect(codes(graph)).toEqual(['BAD_HANDLE']);
    });

    it('flags a handle on an edge from a non-condition node', () => {
      const graph = validGraph();
      graph.edges = graph.edges.map((e) => (e.id === 'e2' ? { ...e, sourceHandle: 'yes' } : e));
      expect(validateGraph(graph)).toEqual([expect.objectContaining({ code: 'BAD_HANDLE', edgeId: 'e2', nodeId: 'a' })]);
    });
  });

  it('reports all errors, not just the first', () => {
    const graph = validGraph();
    graph.nodes.push(start('s2'), video('lonely'), video('x'), video('y'));
    graph.edges.push(edge('cyc1', 'x', 'y'), edge('cyc2', 'y', 'x'), edge('bad', 'k', 'lonely'));
    expect(new Set(codes(graph))).toEqual(new Set(['START_COUNT', 'CYCLE', 'UNREACHABLE', 'BAD_HANDLE']));
  });
});

describe('topologicalOrder', () => {
  it('starts with Start and puts every node after its parents', () => {
    const graph = validGraph();
    const order = topologicalOrder(graph);
    expect(order[0]).toBe('s');
    expect(order).toHaveLength(graph.nodes.length);
    for (const e of graph.edges) {
      expect(order.indexOf(e.source)).toBeLessThan(order.indexOf(e.target));
    }
  });

  it('puts Start first even when it is not first in the nodes array', () => {
    const graph = validGraph();
    graph.nodes.reverse();
    expect(topologicalOrder(graph)[0]).toBe('s');
  });

  it('waits for all parents (diamond)', () => {
    const graph: Graph = {
      nodes: [start('s'), video('v1'), video('v2'), campaign('c')],
      edges: [edge('e1', 's', 'v1'), edge('e2', 's', 'v2'), edge('e3', 'v1', 'c'), edge('e4', 'v2', 'c')],
    };
    expect(topologicalOrder(graph)).toEqual(['s', 'v1', 'v2', 'c']);
  });

  it('throws on a cycle', () => {
    const graph: Graph = {
      nodes: [start('s'), video('A'), video('B')],
      edges: [edge('e1', 's', 'A'), edge('e2', 'A', 'B'), edge('e3', 'B', 'A')],
    };
    expect(() => topologicalOrder(graph)).toThrow(/cycle/);
  });
});
