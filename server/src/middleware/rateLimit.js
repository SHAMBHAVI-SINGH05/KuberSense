const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

function jsonHandler(message) {
  return (req, res) => res.status(429).json({ error: { message } });
}

// Builds a limiter: at most `limit` requests per IP address per `windowMs`.
// A factory (instead of one fixed limiter) lets tests create a tiny one.
function createAuthLimiter({ limit = 20, windowMs = 15 * 60 * 1000, skip } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8', // tells the client its remaining quota via RateLimit headers
    legacyHeaders: false,
    skip,
    handler: jsonHandler('Too many attempts. Please try again later.'),
  });
}

// AI calls cost money/quota, so they are limited per USER (not per IP).
// Must run after requireAuth, which sets req.user.
function createAiLimiter({ limit = 10, windowMs = 60 * 1000, skip } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${req.user.id}`,
    skip,
    handler: jsonHandler('Too many AI requests. Please wait a minute and try again.'),
  });
}

// Skipped in the test environment so API tests can call routes many times;
// the limiters themselves have their own tests.
const isTest = () => env.NODE_ENV === 'test';
const authLimiter = createAuthLimiter({ skip: isTest });
const aiLimiter = createAiLimiter({ skip: isTest });

module.exports = { createAuthLimiter, createAiLimiter, authLimiter, aiLimiter };
