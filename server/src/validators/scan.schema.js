const { z } = require('zod');

const createScanSchema = z.object({
  title: z.string().trim().max(120, 'Title must be at most 120 characters').optional(),
  yaml: z
    .string({ error: 'yaml is required' })
    .max(1024 * 1024, 'YAML is too large (max 1 MiB)'),
  source: z.enum(['paste', 'upload', 'fix']).default('paste'),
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

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const compareQuerySchema = z
  .object({ base: objectId, target: objectId })
  .refine((q) => q.base !== q.target, { message: 'Choose two different scans', path: ['target'] });

const previewFixesSchema = z.object({
  findingIds: z.array(objectId).min(1, 'Choose at least one fix').max(500),
});

// A follow-up question, with the last few messages so the AI understands "it" and "that".
const askSchema = z.object({
  question: z.string({ error: 'Question is required' }).trim().min(3, 'Question is too short').max(500),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(3000) }))
    .max(6)
    .default([]),
});

module.exports = { createScanSchema, listScansQuerySchema, compareQuerySchema, previewFixesSchema, askSchema };
