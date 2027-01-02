import { RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError';

const managed = new Set(['isDeleted', 'deletedAt', 'convertedAt', 'convertedDeal',
  'convertedClient', 'convertedProject', 'previousStatus', 'leadSource']);

export const protectLifecycle: RequestHandler = (req, _res, next) => {
  if (Object.keys(req.body || {}).some(key => key.startsWith('$') || key.includes('.') || managed.has(key))) {
    return next(ApiError.badRequest('Use the record actions to change deletion or conversion details.'));
  }
  next();
};
