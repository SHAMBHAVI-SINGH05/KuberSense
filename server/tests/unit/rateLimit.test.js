const express = require('express');
const request = require('supertest');
const { createAuthLimiter } = require('../../src/middleware/rateLimit');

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
