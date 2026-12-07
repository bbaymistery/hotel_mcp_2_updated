import { describe, expect, it } from 'vitest';
import { MAX_EDGES, MAX_NODES, workflowSchema } from '../../src/workflow/workflow.schema.js';

const pos = { x: 0, y: 0 };

function validWorkflow() {
  return {
    version: 1,
    nodes: [
      { id: 'n1', type: 'start', position: pos, data: {} },
      { id: 'n2', type: 'audience', position: pos, data: { country: 'AZ', ageMin: 18, ageMax: 35 } },
      { id: 'n3', type: 'video', position: pos, data: { prompt: '15s product demo' } },
      { id: 'n4', type: 'campaign', position: pos, data: { name: 'Test A', dailyBudgetCents: 5000 } },
      { id: 'n5', type: 'condition', position: pos, data: { maxCpaCents: 2000 } },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2' },
      { id: 'e2', source: 'n5', target: 'n3', sourceHandle: 'yes' },
    ],
  };
}

function withNodeData(type: string, data: unknown) {
  const wf = validWorkflow();
  return { ...wf, nodes: wf.nodes.map((n) => (n.type === type ? { ...n, data } : n)) };
}

describe('workflowSchema', () => {
  it('accepts the design D3 example', () => {
    expect(workflowSchema.safeParse(validWorkflow()).success).toBe(true);
  });

  it('rejects a campaign with dailyBudgetCents above the cap (500000)', () => {
    const result = workflowSchema.safeParse(withNodeData('campaign', { name: 'Big', dailyBudgetCents: 500000 }));
    expect(result.success).toBe(false);
  });

  it.each([
    ['below minimum', 99],
    ['float', 5000.5],
    ['at cap + 1', 100001],
  ])('rejects dailyBudgetCents %s', (_label, cents) => {
    const result = workflowSchema.safeParse(withNodeData('campaign', { name: 'X', dailyBudgetCents: cents }));
    expect(result.success).toBe(false);
  });

  it('accepts dailyBudgetCents at the limits (100 and 100000)', () => {
    for (const cents of [100, 100000]) {
      expect(workflowSchema.safeParse(withNodeData('campaign', { name: 'X', dailyBudgetCents: cents })).success).toBe(
        true,
      );
    }
  });

  it('rejects a node of type email', () => {
    const wf = validWorkflow();
    const result = workflowSchema.safeParse({
      ...wf,
      nodes: [...wf.nodes, { id: 'n9', type: 'email', position: pos, data: {} }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects audience with ageMin > ageMax (40 / 20)', () => {
    const result = workflowSchema.safeParse(withNodeData('audience', { country: 'AZ', ageMin: 40, ageMax: 20 }));
    expect(result.success).toBe(false);
  });

  it.each([
    ['lowercase country', { country: 'az', ageMin: 18, ageMax: 35 }],
    ['3-letter country', { country: 'AZE', ageMin: 18, ageMax: 35 }],
    ['age below 13', { country: 'AZ', ageMin: 12, ageMax: 35 }],
    ['age above 100', { country: 'AZ', ageMin: 18, ageMax: 101 }],
  ])('rejects audience with %s', (_label, data) => {
    expect(workflowSchema.safeParse(withNodeData('audience', data)).success).toBe(false);
  });

  it.each([
    ['empty prompt', ''],
    ['prompt over 500 chars', 'a'.repeat(501)],
  ])('rejects video with %s', (_label, prompt) => {
    expect(workflowSchema.safeParse(withNodeData('video', { prompt })).success).toBe(false);
  });

  it.each([0, -1, 1.5])('rejects condition maxCpaCents %s', (maxCpaCents) => {
    expect(workflowSchema.safeParse(withNodeData('condition', { maxCpaCents })).success).toBe(false);
  });

  it('rejects unknown keys (strict) on node data, node, edge and root', () => {
    const wf = validWorkflow();
    expect(workflowSchema.safeParse(withNodeData('video', { prompt: 'x', extra: 1 })).success).toBe(false);
    expect(workflowSchema.safeParse(withNodeData('start', { extra: 1 })).success).toBe(false);
    expect(
      workflowSchema.safeParse({ ...wf, nodes: wf.nodes.map((n) => ({ ...n, selected: true })) }).success,
    ).toBe(false);
    expect(workflowSchema.safeParse({ ...wf, edges: wf.edges.map((e) => ({ ...e, animated: true })) }).success).toBe(
      false,
    );
    expect(workflowSchema.safeParse({ ...wf, extra: 1 }).success).toBe(false);
  });

  it('rejects a version other than 1', () => {
    expect(workflowSchema.safeParse({ ...validWorkflow(), version: 2 }).success).toBe(false);
  });

  it(`rejects more than ${MAX_NODES} nodes or ${MAX_EDGES} edges`, () => {
    const wf = validWorkflow();
    const nodes = Array.from({ length: MAX_NODES + 1 }, (_, i) => ({
      id: `v${i}`,
      type: 'video',
      position: pos,
      data: { prompt: 'p' },
    }));
    const edges = Array.from({ length: MAX_EDGES + 1 }, (_, i) => ({ id: `e${i}`, source: 'n1', target: 'n2' }));
    expect(workflowSchema.safeParse({ ...wf, nodes }).success).toBe(false);
    expect(workflowSchema.safeParse({ ...wf, edges }).success).toBe(false);
  });
});
