import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND');
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.code, err.errors);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, 422, 'Database validation failed', 'DB_VALIDATION_ERROR', errors);
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, `Invalid identifier format for ${err.path}`, 'INVALID_ID');
  }

  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
    return sendError(res, 409, 'A record with the same unique identifier already exists', 'DUPLICATE_KEY');
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  return sendError(res, 500, message, 'INTERNAL_SERVER_ERROR');
}
