import type { Response } from 'express';
import type { PaginationMeta } from '@holstein/shared-types';

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  meta?: PaginationMeta,
): Response {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
    timestamp: new Date().toISOString(),
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code = 'INTERNAL_ERROR',
  errors?: Array<{ field?: string; message: string }>,
): Response {
  return res.status(statusCode).json({
    success: false,
    message,
    code,
    ...(errors ? { errors } : {}),
    timestamp: new Date().toISOString(),
  });
}
