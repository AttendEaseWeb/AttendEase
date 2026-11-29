import { Request, Response, NextFunction } from "express";

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface AppError extends Error {
  statusCode?: number;
  details?: unknown;
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  const statusCode = err.statusCode || 500;
  const isServerError = statusCode >= 500;
  const message = isServerError
    ? process.env.NODE_ENV === "production"
      ? "Internal Server Error"
      : err.message || "Internal Server Error"
    : err.message || "Request failed";

  if (isServerError) {
    console.error(`[API Error ${statusCode}]:`, err.stack || err);
  } else {
    console.warn(`[API Error ${statusCode}]: ${message}`);
  }

  res.status(statusCode).json({
    error: {
      message,
      statusCode,
      ...(err.details ? { details: err.details } : {}),
      timestamp: new Date().toISOString(),
    },
  });
}
