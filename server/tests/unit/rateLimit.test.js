const express = require('express');
const request = require('supertest');
const { createAuthLimiter, createAiLimiter } = require('../../src/middleware/rateLimit');

describe('auth rate limiter', () => {
  it('blocks requests over the limit with 429 and a JSON message', async () => {
    // A tiny app with a limit of 2 requests, so we can hit it quickly.
    const app = express();
    app.post('/login', createAuthLimiter({ limit: 2 }), (req, res) => res.json({ ok: true }));

    expect((await request(app).post('/login')).status).toBe(200);
    expect((await request(app).post('/login')).status).toBe(200);

    const blocked = await request(app).post('/login');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toMatch(/Too many attempts/);
  });
});

describe('AI rate limiter', () => {
  it('limits per user, not per IP', async () => {
    const app = express();
    // Fake login: the user id comes from a header, just for this test.
    app.use((req, res, next) => { req.user = { id: req.get('x-user') }; next(); });
    app.post('/ai', createAiLimiter({ limit: 1 }), (req, res) => res.json({ ok: true }));

    expect((await request(app).post('/ai').set('x-user', 'alice')).status).toBe(200);
    expect((await request(app).post('/ai').set('x-user', 'alice')).status).toBe(429);
    expect((await request(app).post('/ai').set('x-user', 'bob')).status).toBe(200); // same IP, other user
  });
});
