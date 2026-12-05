import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import type { Server } from 'node:http';
import express from 'express';
import { apiErrorHandler } from '../../src/api/middleware/error-handler.js';
import { AppError } from '../../src/errors/app-error.js';

const passThroughCases: Array<{ name: string; status: number; error: AppError }> = [
  { name: 'INVALID_INPUT', status: 400, error: AppError.invalidInput('Bad input.', { field: 'guests' }) },
  { name: 'CAPACITY_EXCEEDED', status: 400, error: AppError.capacityExceeded(5, 2) },
  {
    name: 'ROOM_UNAVAILABLE',
    status: 409,
    error: AppError.roomUnavailable('room_x', '2030-01-01', '2030-01-03')
  },
  { name: 'IDEMPOTENCY_CONFLICT', status: 409, error: AppError.idempotencyConflict('key_1') },
  { name: 'ROOM_INACTIVE', status: 422, error: AppError.roomInactive('room_x', 'MAINTENANCE') },
  {
    name: 'DATABASE_BUSY',
    status: 503,
    error: new AppError('DATABASE_BUSY', 'Database is busy.', { retryAfterMs: 100 })
  }
];

describe('apiErrorHandler', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = express();
    app.get('/throw-plain', () => {
      throw new Error('db password=secret');
    });
    app.get('/throw-internal', () => {
      throw new AppError('INTERNAL_ERROR', 'internal detail', { query: 'SELECT secret' });
    });
    app.get('/throw-not-found', () => {
      throw AppError.roomNotFound('room_x');
    });
    for (const { name, error } of passThroughCases) {
      app.get(`/throw-${name}`, () => {
        throw error;
      });
    }
    app.use(apiErrorHandler);

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (typeof addr === 'object' && addr !== null) {
          baseUrl = `http://localhost:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns a generic 500 body for an unexpected Error without leaking its message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await fetch(`${baseUrl}/throw-plain`);
    const text = await res.text();

    expect(res.status).toBe(500);
    expect(JSON.parse(text)).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' }
    });
    expect(text).not.toContain('secret');
  });

  it('logs the original error on the server for an unexpected Error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await fetch(`${baseUrl}/throw-plain`);

    expect(spy).toHaveBeenCalledWith(
      '[API Error]',
      expect.objectContaining({ message: 'db password=secret' })
    );
  });

  it('hides the message and details of an AppError that maps to 500, and logs it', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await fetch(`${baseUrl}/throw-internal`);
    const text = await res.text();

    expect(res.status).toBe(500);
    expect(JSON.parse(text)).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.', details: null }
    });
    expect(text).not.toContain('internal detail');
    expect(text).not.toContain('secret');
    expect(spy).toHaveBeenCalledWith(
      '[API Error]',
      expect.objectContaining({ code: 'INTERNAL_ERROR', message: 'internal detail' })
    );
  });

  it('keeps 4xx AppError responses unchanged', async () => {
    const res = await fetch(`${baseUrl}/throw-not-found`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: {
        code: 'ROOM_NOT_FOUND',
        message: "Room with ID 'room_x' was not found.",
        details: { roomId: 'room_x' }
      }
    });
  });

  it.each(passThroughCases)(
    'keeps the $name AppError response unchanged with status $status',
    async ({ name, status, error }) => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const res = await fetch(`${baseUrl}/throw-${name}`);

      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({
        error: { code: name, message: error.message, details: error.details }
      });
      expect(spy).not.toHaveBeenCalled();
    }
  );
});
