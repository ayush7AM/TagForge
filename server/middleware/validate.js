import { z } from 'zod';

// Schema for the /api/annotate request body
export const annotateSchema = z.object({
  text: z
    .string()
    .trim()
    .min(5, 'Text must be at least 5 characters')
    .max(2000, 'Text must be at most 2000 characters'),
});

// Schema for auth registration
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// Schema for auth login
export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

/**
 * Express middleware factory for Zod validation.
 * Validates req.body against the given schema.
 */
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map(i => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return res.status(400).json({ error: 'Validation failed', details: errors });
    }
    req.validated = result.data;
    next();
  };
}
