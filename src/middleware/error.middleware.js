import { isProd } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details || null;

  // Mongoose duplicate key error (E11000)
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {});
    const fieldLabel = fields.length ? fields.join(', ') : 'field';
    message = `A record with this ${fieldLabel} already exists.`;
    details = fields.map((field) => ({
      field,
      message: `${field} must be unique`,
    }));
  }

  // Mongoose CastError (e.g., invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}: ${err.value}`;
  }

  // Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Malformed JSON payload
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body.';
  }

  const payload = {
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(!isProd && statusCode >= 500 ? { stack: err.stack } : {}),
  };

  if (statusCode >= 500 && !isProd) {
    console.error('[ERROR]', err);
  }

  return res.status(statusCode).json(payload);
}
