import multer from 'multer';
import { Prisma } from '@prisma/client';
import { AppError, notFound } from '../core/errors.js';

export const routeNotFound = (req, res, next) => next(notFound('This address'));

function translate(error) {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    return new AppError(400, 'UPLOAD_ERROR',
      error.code === 'LIMIT_FILE_SIZE' ? 'The file is too large.' : 'The file could not be uploaded.');
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return new AppError(409, 'DUPLICATE', `A record with the same ${fieldName(error)} already exists.`);
    }
    if (error.code === 'P2025') return notFound();
    if (error.code === 'P2003') {
      return new AppError(409, 'IN_USE', 'This record is linked to other records.');
    }
  }
  if (error.type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'The request is not valid JSON.');
  if (error.type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'The request is too large.');
  return null;
}

const fieldName = (error) => [].concat(error.meta?.target ?? 'value').join(' and ');

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  const known = translate(error);
  if (!known) console.error(`${req.method} ${req.path} failed:`, error);
  const { status, code, message, details } = known ?? {
    status: 500, code: 'SERVER_ERROR', message: 'Something went wrong on our side. Please try again.',
  };
  res.status(status).json({ success: false, error: { code, message, ...(details ? { details } : {}) } });
}
