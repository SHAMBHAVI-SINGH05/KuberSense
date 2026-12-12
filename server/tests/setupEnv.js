// Runs before every test file (see "setupFiles" in package.json).
// Values set here win over server/.env, because dotenv never overwrites
// variables that already exist. So tests never use real secrets.
const dotenv = require('dotenv');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-validation-123';
process.env.JWT_EXPIRES_IN = '1h';
// AI: a fake key (fetch is always mocked in tests — no real Groq calls) and a short timeout.
process.env.GROQ_API_KEY = 'test-groq-key';
process.env.GROQ_MODEL = 'test-model';
process.env.AI_TIMEOUT_MS = '500';

// Read server/.env into a separate object (not into process.env) so we can
// pick out the database URL for tests.
const fileVars = {};
dotenv.config({ quiet: true, processEnv: fileVars });

// Tests use the same Atlas cluster but a separate database
// (tests/helpers/db.js forces the name kubesense_test_<worker>).
// MONGODB_URI_TEST can point somewhere else if ever needed.
process.env.TEST_MONGODB_URI =
  process.env.MONGODB_URI_TEST ||
  fileVars.MONGODB_URI_TEST ||
  process.env.MONGODB_URI ||
  fileVars.MONGODB_URI ||
  '';

// Set to empty (not deleted): dotenv skips variables that already exist,
// so the app code inside tests can never pick up the real database URL.
process.env.MONGODB_URI = '';
