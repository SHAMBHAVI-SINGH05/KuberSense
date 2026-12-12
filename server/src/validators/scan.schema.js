const { z } = require('zod');

const createScanSchema = z.object({
  title: z.string().trim().max(120, 'Title must be at most 120 characters').optional(),
  yaml: z
    .string({ error: 'yaml is required' })
    .max(1_000_000, 'YAML is too large (max 1 MB)'),
  source: z.enum(['paste', 'upload']).default('paste'),
  fileName: z
    .string()
    .trim()
    .max(255)
    .regex(/\.ya?ml$/i, 'Only .yaml or .yml files are supported')
    .optional(),
});

// Query string values always arrive as text, so numbers use z.coerce.
const listScansQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    severity: z.enum(['Critical', 'High', 'Medium', 'Low']).optional(),
    minScore: z.coerce.number().min(0).max(100).optional(),
    maxScore: z.coerce.number().min(0).max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .refine((q) => q.minScore === undefined || q.maxScore === undefined || q.minScore <= q.maxScore, {
    message: 'minScore must be less than or equal to maxScore',
    path: ['minScore'],
  });

module.exports = { createScanSchema, listScansQuerySchema };
