import rateLimit from 'express-rate-limit';

/**
 * Rate limiter for the annotation endpoint.
 * 15 requests per minute per IP.
 */
export const annotateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many annotation requests. Please wait a minute before trying again.',
  },
});

/**
 * Rate limiter for auth endpoints.
 * 10 requests per 15 minutes per IP.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again later.',
  },
});
