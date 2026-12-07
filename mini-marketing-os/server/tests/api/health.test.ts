import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

// Replace one empty router with routes that throw, so the real app's error handler is exercised.
vi.mock('../../src/routes/runs.router.js', async () => {
  const { Router } = await import('express');
  const { AppError } = await import('../../src/errors.js');
  const { z } = await import('zod');
  const runsRouter = Router();
  runsRouter.get('/__test/boom', () => {
    throw new Error('secret detail');
  });
  runsRouter.get('/__test/async-boom', async () => {
    await Promise.resolve();
    throw new Error('secret detail');
  });
  runsRouter.get('/__test/app-error', () => {
    throw new AppError('CONFLICT', 409, 'Already exists', { key: 'A' });
  });
  runsRouter.get('/__test/zod', () => {
    z.object({ name: z.string() }).parse({});
  });
  runsRouter.post('/__test/echo', (req, res) => {
    res.json(req.body);
  });
  return { runsRouter };
});

const { createApp } = await import('../../src/app.js');
const app = createApp();

describe('GET /health', () => {
  it('returns 200 { ok: true }', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});

describe('unknown route', () => {
  it('returns 404 with NOT_FOUND error body', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('error handler', () => {
  it.each(['/api/__test/boom', '/api/__test/async-boom'])(
    'maps a thrown plain Error to 500 INTERNAL without leaking details (%s)',
    async (path) => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const res = await request(app).get(path);
      spy.mockRestore();

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Internal server error' } });
      expect(res.text).not.toContain('secret detail');
      expect(res.text).not.toContain('at ');
      expect(res.text).not.toMatch(/stack/i);
    },
  );

  it('maps AppError to its status, code, message and details', async () => {
    const res = await request(app).get('/api/__test/app-error');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'CONFLICT', message: 'Already exists', details: { key: 'A' } } });
  });

  it('maps ZodError to 400 INVALID_INPUT with issue details', async () => {
    const res = await request(app).get('/api/__test/zod');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
    expect(res.body.error.details).toEqual([expect.objectContaining({ path: 'name' })]);
  });

  it('maps malformed JSON to 400 INVALID_INPUT', async () => {
    const res = await request(app)
      .post('/api/__test/echo')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { code: 'INVALID_INPUT', message: 'Malformed request body' } });
  });

  it('keeps the status of other body-parser errors (413 payload too large)', async () => {
    const res = await request(app)
      .post('/api/__test/echo')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ big: 'x'.repeat(200_000) }));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: { code: 'INVALID_INPUT', message: 'Invalid request body' } });
  });
});
