import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectTestDb, getTestPrisma, resetDb } from '../helpers/test-db.js';

const app = createApp();
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

const day = (spend: number, conversions: number) => ({
  impressions: 100,
  clicks: 10,
  conversions,
  spend_cents: spend,
  revenue_cents: 0,
});

async function createProject(): Promise<string> {
  const res = await request(app).post('/api/projects').send({ name: 'Spring launch' });
  expect(res.status).toBe(201);
  return res.body.id;
}

async function createExperiment(projectId: string): Promise<string> {
  const res = await request(app)
    .post(`/api/projects/${projectId}/experiments`)
    .send({ name: 'Hook test', hypothesis: 'Video hook B lowers CPA', primary_metric: 'CPA' });
  expect(res.status).toBe(201);
  return res.body.id;
}

async function createVariant(experimentId: string, key: string) {
  return request(app).post(`/api/experiments/${experimentId}/variants`).send({ key, name: `Variant ${key}` });
}

async function setup(): Promise<{ experimentId: string; variantId: string }> {
  const experimentId = await createExperiment(await createProject());
  const res = await createVariant(experimentId, 'A');
  expect(res.status).toBe(201);
  return { experimentId, variantId: res.body.id };
}

beforeAll(() => {
  getTestPrisma();
});

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

describe('projects', () => {
  it('creates and lists projects', async () => {
    const projectId = await createProject();
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(200);
    // Contains, not equals: other DB test files may add projects in parallel.
    expect(res.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: projectId, name: 'Spring launch' })]),
    );
  });

  it('rejects an empty name with 400 INVALID_INPUT', async () => {
    const res = await request(app).post('/api/projects').send({ name: '  ' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });
});

describe('experiments and variants', () => {
  it('returns the experiment with status DRAFT and both variants', async () => {
    const experimentId = await createExperiment(await createProject());
    expect((await createVariant(experimentId, 'A')).status).toBe(201);
    expect((await createVariant(experimentId, 'B')).status).toBe(201);

    const res = await request(app).get(`/api/experiments/${experimentId}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: experimentId,
      hypothesis: 'Video hook B lowers CPA',
      primary_metric: 'CPA',
      status: 'DRAFT',
    });
    expect(res.body.variants.map((v: { key: string }) => v.key)).toEqual(['A', 'B']);
  });

  it('rejects a duplicate variant key with 409 CONFLICT', async () => {
    const { experimentId } = await setup();
    const res = await createVariant(experimentId, 'A');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('rejects a variant for an unknown experiment with 404 NOT_FOUND', async () => {
    const res = await createVariant(UNKNOWN_ID, 'A');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('stores a blank variant description as null', async () => {
    const experimentId = await createExperiment(await createProject());
    const res = await request(app)
      .post(`/api/experiments/${experimentId}/variants`)
      .send({ key: 'A', name: 'Variant A', description: '   ' });
    expect(res.status).toBe(201);
    expect(res.body.description).toBeNull();
  });

  it('rejects an experiment for an unknown project with 404 NOT_FOUND', async () => {
    const res = await request(app)
      .post(`/api/projects/${UNKNOWN_ID}/experiments`)
      .send({ name: 'x', hypothesis: 'y', primary_metric: 'CPA' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 404 for an unknown experiment and 400 for a non-uuid id', async () => {
    const missing = await request(app).get(`/api/experiments/${UNKNOWN_ID}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    const res = await request(app).get('/api/experiments/not-a-uuid');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it('rejects an unknown primary metric with 400 INVALID_INPUT', async () => {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/experiments`)
      .send({ name: 'x', hypothesis: 'y', primary_metric: 'CPM' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });
});

describe('PUT /api/variants/:id/metrics/:date', () => {
  it('upserts: writing the same day twice keeps one row with the second values', async () => {
    const { variantId } = await setup();
    const first = await request(app).put(`/api/variants/${variantId}/metrics/2026-12-01`).send(day(1000, 1));
    expect(first.status).toBe(200);
    const second = await request(app).put(`/api/variants/${variantId}/metrics/2026-12-01`).send(day(2500, 2));
    expect(second.status).toBe(200);
    expect(second.body).toMatchObject({ date: '2026-12-01', spend_cents: 2500, conversions: 2 });

    const rows = await getTestPrisma().metric.findMany({ where: { variantId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ spendCents: 2500, conversions: 2 });
  });

  it('stores the requested calendar day as 00:00 UTC (no timezone shift)', async () => {
    const { variantId } = await setup();
    await request(app).put(`/api/variants/${variantId}/metrics/2026-12-01`).send(day(1000, 1)).expect(200);
    const rows = await getTestPrisma().metric.findMany({ where: { variantId } });
    expect(rows[0]?.date.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  // Validation-only tests use an unknown variant id: params and body are checked with zod before any
  // DB access, so a 400 here proves the input is rejected first (and costs no DB round trips).
  it('rejects spend_cents: 12.5 with 400 INVALID_INPUT', async () => {
    const res = await request(app)
      .put(`/api/variants/${UNKNOWN_ID}/metrics/2026-12-01`)
      .send({ ...day(0, 0), spend_cents: 12.5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it.each([
    ['a negative number', { ...day(0, 0), clicks: -1 }],
    ['a missing field', { impressions: 1, clicks: 1, conversions: 0, spend_cents: 0 }],
    ['a number above the INT range', { ...day(0, 0), revenue_cents: 2_147_483_648 }],
  ])('rejects %s with 400 INVALID_INPUT', async (_label, body) => {
    const res = await request(app).put(`/api/variants/${UNKNOWN_ID}/metrics/2026-12-01`).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-1', '01-12-2026', '2026-12-01T00:00:00Z'])(
    'rejects the date %s with 400 INVALID_INPUT',
    async (date) => {
      const res = await request(app).put(`/api/variants/${UNKNOWN_ID}/metrics/${date}`).send(day(0, 0));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_INPUT');
    },
  );

  it('returns 404 NOT_FOUND for an unknown variant', async () => {
    const res = await request(app).put(`/api/variants/${UNKNOWN_ID}/metrics/2026-12-01`).send(day(0, 0));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('GET /api/experiments/:id/report', () => {
  it('computes CPA from summed numbers, and null CPA with zero conversions', async () => {
    const { experimentId, variantId } = await setup();
    const variantB = await createVariant(experimentId, 'B');
    await request(app).put(`/api/variants/${variantId}/metrics/2026-12-01`).send(day(1000, 1)).expect(200);
    await request(app).put(`/api/variants/${variantId}/metrics/2026-12-02`).send(day(3000, 3)).expect(200);
    await request(app).put(`/api/variants/${variantB.body.id}/metrics/2026-12-01`).send(day(500, 0)).expect(200);

    const res = await request(app).get(`/api/experiments/${experimentId}/report`);
    expect(res.status).toBe(200);
    expect(res.body.primary_metric).toBe('CPA');
    const [a, b] = res.body.variants;
    expect(a).toMatchObject({ key: 'A', spend_cents: 4000, conversions: 4, cpa_cents: 1000, clicks: 20 });
    expect(a.ctr).toBeCloseTo(0.1);
    expect(b).toMatchObject({ key: 'B', spend_cents: 500, conversions: 0, cpa_cents: null, roas: 0 });
  });

  it('returns null ratios for a variant without metrics', async () => {
    const { experimentId } = await setup();
    const res = await request(app).get(`/api/experiments/${experimentId}/report`);
    expect(res.status).toBe(200);
    expect(res.body.variants[0]).toMatchObject({
      spend_cents: 0,
      ctr: null,
      cpc_cents: null,
      cr: null,
      cpa_cents: null,
      roas: null,
    });
  });

  it('returns 404 NOT_FOUND for an unknown experiment', async () => {
    const res = await request(app).get(`/api/experiments/${UNKNOWN_ID}/report`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
