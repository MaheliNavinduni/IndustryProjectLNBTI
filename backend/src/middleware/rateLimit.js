import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const limiter = (minutes, limit, message) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (req, res) =>
      res.status(429).json({ success: false, error: { code: 'TOO_MANY_REQUESTS', message } }),
  });

export const generalLimit = limiter(1, 300, 'Too many requests. Please wait a minute.');
export const authLimit = limiter(15, 30, 'Too many attempts. Please wait 15 minutes and try again.');
export const emailLimit = limiter(60, 10, 'Too many requests. Please try again in an hour.');
export const uploadLimit = limiter(15, 40, 'Too many uploads. Please wait a few minutes.');
