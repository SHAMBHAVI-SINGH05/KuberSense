require('dotenv').config({ quiet: true }); // copy server/.env into process.env (quiet: no log line)
const { z } = require('zod');

// The shape we expect. Values in process.env are always strings,
// so z.coerce.number() turns "5000" into 5000.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().optional(),   // checked in db.js, so tests can run without a DB
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  // Secret used to sign login tokens. Long + random, or tokens could be forged.
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),   // how long a login lasts
  // AI (optional): without a key the app still scans; AI endpoints answer 503.
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().min(1).default('llama-3.3-70b-versatile'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  console.error('Invalid environment variables:\n' + problems.join('\n'));
  process.exit(1);                    // fail fast with a clear message
}

module.exports = result.data;
