const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

// Builds a limiter: at most `limit` requests per IP address per `windowMs`.
// A factory (instead of one fixed limiter) lets tests create a tiny one.
function createAuthLimiter({ limit = 20, windowMs = 15 * 60 * 1000, skip } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8', // tells the client its remaining quota via RateLimit headers
    legacyHeaders: false,
    skip,
    handler: (req, res) => {
      res.status(429).json({ error: { message: 'Too many attempts. Please try again later.' } });
    },
  });
}

// Used on /register and /login. Skipped in the test environment so the
// API tests can log in many times; the limiter itself has its own test.
const authLimiter = createAuthLimiter({ skip: () => env.NODE_ENV === 'test' });

module.exports = { createAuthLimiter, authLimiter };
