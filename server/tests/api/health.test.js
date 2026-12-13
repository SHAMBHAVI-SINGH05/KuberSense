const request = require('supertest');
const app = require('../../src/app');

describe('GET /api/health', () => {
  it('reports the service as not ready when MongoDB is disconnected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.ready).toBe(false);
    expect(res.body.db).toBe('disconnected');
  });
});

describe('Unknown routes', () => {
  it('return a 404 JSON error from the central handler', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });
});
