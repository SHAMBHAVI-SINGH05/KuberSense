const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const db = require('../helpers/db');

// API tests use the isolated local MongoDB test service configured explicitly.
jest.setTimeout(30000);

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const validUser = { name: 'Asha Rao', email: 'Asha@Example.com', password: 'correct-horse-9' };

function getCookie(res) {
  return (res.headers['set-cookie'] || []).find((c) => c.startsWith('token='));
}

describe('POST /api/auth/register', () => {
  it('creates a user, returns 201 and sets an httpOnly cookie', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();

    const cookie = getCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const stored = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');

    expect(stored.passwordHash).not.toBe(validUser.password);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
  });

  it('rejects a duplicate email (case-insensitive) with 409', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'ASHA@example.com' });

    expect(res.status).toBe(409);
  });

  it('rejects invalid input with 422 and per-field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(422);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('rejects a missing body with 422', async () => {
    const res = await request(app).post('/api/auth/register');
    expect(res.status).toBe(422);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(validUser);
  });

  it('logs in with correct credentials and sets a cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('asha@example.com');
    expect(getCookie(res)).toBeDefined();
  });

  it('returns the same 401 message for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever-123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
    expect(getCookie(wrongPassword)).toBeUndefined();
  });
});

describe('Protected route GET /api/auth/me', () => {
  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 with a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'token=not.a.real-token');
    expect(res.status).toBe(401);
  });

  it('returns the user when logged in, and 401 again after logout', async () => {
    const agent = request.agent(app); // an agent keeps cookies between requests, like a browser

    await agent.post('/api/auth/register').send(validUser);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('asha@example.com');

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);

    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
  });
});
