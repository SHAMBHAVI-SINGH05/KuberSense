// Keep tests independent of server/.env. Database tests require an explicit
// TEST_MONGODB_URI, and tests/helpers/db.js accepts only a local MongoDB host.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-validation-123';
process.env.JWT_EXPIRES_IN = '1h';
process.env.GROQ_API_KEY = 'test-groq-key';
process.env.GROQ_MODEL = 'test-model';
process.env.AI_TIMEOUT_MS = '500';

// Do not allow dotenv in application modules to load a real DB URL during tests.
process.env.MONGODB_URI = '';
process.env.MONGODB_URI_TEST = '';
process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || '';
