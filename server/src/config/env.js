require('dotenv').config({ quiet: true }); // copy server/.env into process.env (quiet: no log line)
const { z } = require('zod');

// The shape we expect. Values in process.env are always strings,
// so z.coerce.number() turns "5000" into 5000.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().optional(),   // checked in db.js, so tests can run without a DB
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  console.error('Invalid environment variables:\n' + problems.join('\n'));
  process.exit(1);                    // fail fast with a clear message
}

module.exports = result.data;
