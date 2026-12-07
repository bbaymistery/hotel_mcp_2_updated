import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

export const ERROR_STATUS = {
  INVALID_INPUT: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_WORKFLOW: 422,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: unknown };
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: unknown;

  constructor(code: ErrorCode, status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function body(code: ErrorCode, message: string, details?: unknown): ErrorBody {
  return details === undefined ? { error: { code, message } } : { error: { code, message, details } };
}

/**
 * Client errors from express.json() (body-parser / http-errors): a 4xx `status` plus a `type`
 * such as 'entity.parse.failed' (malformed JSON) or 'entity.too.large' (413). Returns the status or null.
 */
function bodyParserError(err: unknown): { status: number; type: string } | null {
  if (typeof err !== 'object' || err === null) return null;
  const status: unknown = Reflect.get(err, 'status');
  const type: unknown = Reflect.get(err, 'type');
  if (typeof status !== 'number' || status < 400 || status >= 500 || typeof type !== 'string') return null;
  return { status, type };
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(ERROR_STATUS.NOT_FOUND).json(body('NOT_FOUND', 'Route not found'));
};

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json(body(err.code, err.message, err.details));
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    }));
    res.status(ERROR_STATUS.INVALID_INPUT).json(body('INVALID_INPUT', 'Invalid input', details));
    return;
  }

  const parserError = bodyParserError(err);
  if (parserError?.type === 'entity.parse.failed') {
    res.status(ERROR_STATUS.INVALID_INPUT).json(body('INVALID_INPUT', 'Malformed request body'));
    return;
  }
  if (parserError) {
    // Keep the parser's own status (e.g. 413, 415); generic message, no internal text.
    res.status(parserError.status).json(body('INVALID_INPUT', 'Invalid request body'));
    return;
  }

  // Unknown error: log server-side only, never leak message or stack to the client.
  console.error(err);
  res.status(ERROR_STATUS.INTERNAL).json(body('INTERNAL', 'Internal server error'));
};
