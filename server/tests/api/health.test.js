const request = require('supertest');
const app = require('../../src/app');

describe('GET /api/health', () => {
  it('returns 200 with status ok (no database needed)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('disconnected'); // tests never connect to Atlas
  });
});

describe('Unknown routes', () => {
  it('return a 404 JSON error from the central handler', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });
});
