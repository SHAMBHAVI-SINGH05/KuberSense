const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { readFixture } = require('../helpers/scan');

jest.setTimeout(30000);

beforeAll(db.connect);
afterEach(async () => {
  await db.clear();
  delete global.fetch;
});
afterAll(db.close);

async function loggedInAgent(email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Owner', email, password: 'password-123' });
  return agent;
}

async function scan(agent, fixture, title) {
  const res = await agent.post('/api/scans').send({ yaml: readFixture(`rules/${fixture}.yaml`), title });
  return res.body.scan;
}

describe('login is required', () => {
  it.each(['/api/dashboard', '/api/workloads', '/api/rules', '/api/settings', '/api/scans/compare'])('%s', async (url) => {
    expect((await request(app).get(url)).status).toBe(401);
  });
});

describe('dashboard and workloads', () => {
  it('counts only my scans', async () => {
    const me = await loggedInAgent('me@example.com');
    const other = await loggedInAgent('other@example.com');
    expect((await me.get('/api/dashboard')).body).toEqual({ totalScans: 0 });

    const a = await scan(me, 'SEC-002.bad', 'First');
    const b = await scan(me, 'REL-001.good', 'Second');
    await scan(other, 'SEC-006.bad', 'Not mine');

    const { body } = await me.get('/api/dashboard');
    expect(body.totalScans).toBe(2);
    expect(body.averages.overall).toBe(Math.round((a.scores.overall + b.scores.overall) / 2));
    expect(body.severityTotals.Critical).toBe(a.severityCounts.Critical + b.severityCounts.Critical);
    expect(body.trend.map((t) => t.title)).toEqual(['First', 'Second']); // oldest first
    expect(body.gate.checked).toBe(2);
    expect(body.topRules[0]).toMatchObject({ ruleId: expect.any(String), count: expect.any(Number) });
  });

  it('shows each workload once, using its latest scan', async () => {
    const me = await loggedInAgent('me@example.com');
    await scan(me, 'SEC-006.bad', 'Old');
    const latest = await scan(me, 'SEC-006.good', 'New');

    const { workloads } = (await me.get('/api/workloads')).body;
    expect(workloads).toHaveLength(1); // ConfigMap is not a workload
    expect(workloads[0]).toMatchObject({ kind: 'Deployment', name: 'api', scanCount: 2, scanId: latest.id });
    expect(workloads[0].history).toHaveLength(2);
    expect(workloads[0].history[1].score).toBeGreaterThan(workloads[0].history[0].score);
  });
});

describe('Fix Studio and compare', () => {
  it('lists fixes, previews them without saving, then compares the result', async () => {
    const me = await loggedInAgent('me@example.com');
    const original = await scan(me, 'SEC-002.bad', 'Original');

    const { fixable } = (await me.get(`/api/scans/${original.id}/fixes`)).body;
    expect(fixable.length).toBeGreaterThan(0);

    const preview = await me.post(`/api/scans/${original.id}/fixes/preview`).send({ findingIds: fixable.map((f) => f.findingId) });
    expect(preview.status).toBe(200);
    expect(preview.body.afterResult.severityCounts.Critical).toBe(0);
    expect((await me.get('/api/scans')).body.total).toBe(1); // preview saved nothing

    const saved = await me.post('/api/scans').send({ yaml: preview.body.after, title: 'Fixed', source: 'fix' });
    expect(saved.status).toBe(201);

    const cmp = await me.get(`/api/scans/compare?base=${original.id}&target=${saved.body.scan.id}`);
    expect(cmp.status).toBe(200);
    expect(cmp.body.fixed.map((f) => f.ruleId)).toContain('SEC-002');
    expect(cmp.body.scoreDelta.overall).toBeGreaterThan(0);
  });

  it('never touches another user\'s scans', async () => {
    const me = await loggedInAgent('me@example.com');
    const other = await loggedInAgent('other@example.com');
    const mine = await scan(me, 'SEC-002.bad', 'Mine');
    const theirs = await scan(other, 'SEC-002.bad', 'Theirs');

    expect((await me.get(`/api/scans/${theirs.id}/fixes`)).status).toBe(404);
    expect((await me.post(`/api/scans/${theirs.id}/fixes/preview`).send({ findingIds: [theirs.findings[0].id] })).status).toBe(404);
    expect((await me.get(`/api/scans/compare?base=${mine.id}&target=${theirs.id}`)).status).toBe(404);
    expect((await me.get(`/api/scans/compare?base=${mine.id}&target=${mine.id}`)).status).toBe(422);
  });
});

describe('settings, policies and rules', () => {
  const policy = {
    thresholds: { minReplicas: 1, maxCpuRequestCores: 4, maxMemoryRequestGiB: 8, maxTotalCpuCores: 16, maxTotalMemoryGiB: 32 },
    disabledRules: ['SEC-002'],
    gate: { minScore: 100, blockCritical: true, blockHigh: true, maxMonthlyCost: null },
  };

  it('starts with defaults; a saved policy changes later scans but not old ones', async () => {
    const me = await loggedInAgent('me@example.com');
    const first = await me.get('/api/settings');
    expect(first.body.settings).toEqual(first.body.defaults);

    const before = await scan(me, 'SEC-002.bad', 'Before');
    expect(before.findings.some((f) => f.ruleId === 'SEC-002')).toBe(true);

    expect((await me.put('/api/settings/policy').send(policy)).status).toBe(200);
    expect((await me.get('/api/settings')).body.settings).toMatchObject(policy);

    const after = await scan(me, 'SEC-002.bad', 'After');
    expect(after.findings.some((f) => f.ruleId === 'SEC-002')).toBe(false);
    expect(after.disabledRules).toEqual(['SEC-002']);
    expect(after.gate.passed).toBe(false);

    const old = await me.get(`/api/scans/${before.id}`);
    expect(old.body.scan.findings.some((f) => f.ruleId === 'SEC-002')).toBe(true);

    const rules = (await me.get('/api/rules')).body.rules;
    expect(rules).toHaveLength(15);
    expect(rules.find((r) => r.id === 'SEC-002').enabled).toBe(false);
    expect(rules.every((r) => r.example.bad && r.example.good)).toBe(true);
  });

  it('rejects an invalid policy', async () => {
    const me = await loggedInAgent('me@example.com');
    const bad = { ...policy, disabledRules: ['NOPE-1'] };
    expect((await me.put('/api/settings/policy').send(bad)).status).toBe(422);
  });

  it('uses my own prices in the cost estimate', async () => {
    const me = await loggedInAgent('me@example.com');
    const normal = await scan(me, 'COST-001.good', 'Default prices');
    await me.put('/api/settings/pricing').send({ cpuPerCoreHour: 0, memoryPerGiBHour: 0 });
    const free = await scan(me, 'COST-001.good', 'Free');
    expect(normal.cost.monthlyCost).toBeGreaterThan(0);
    expect(free.cost.monthlyCost).toBe(0);
  });

  it('changes name and password', async () => {
    const me = await loggedInAgent('me@example.com');
    const renamed = await me.patch('/api/auth/me').send({ name: 'New Name' });
    expect(renamed.body.user.name).toBe('New Name');
    expect(renamed.body.user.passwordHash).toBeUndefined();

    const wrong = await me.put('/api/auth/password').send({ currentPassword: 'nope', newPassword: 'another-pass-1' });
    expect(wrong.status).toBe(422);
    const ok = await me.put('/api/auth/password').send({ currentPassword: 'password-123', newPassword: 'another-pass-1' });
    expect(ok.status).toBe(204);

    const login = (password) => request(app).post('/api/auth/login').send({ email: 'me@example.com', password });
    expect((await login('password-123')).status).toBe(401);
    expect((await login('another-pass-1')).status).toBe(200);
  });
});

describe('Ask AI (Groq mocked)', () => {
  it('answers from the scan, masks secrets, and drops made-up rule IDs', async () => {
    const me = await loggedInAgent('me@example.com');
    const s = await scan(me, 'SEC-002.bad', 'S');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ answer: 'Fix privileged first.', relatedRuleIds: ['SEC-002', 'FAKE-9'] }) } }] }),
    });

    const res = await me.post(`/api/scans/${s.id}/ai/ask`).send({
      question: 'What first? postgres://u:LEAK@h',
      history: [{ role: 'user', text: 'password: LEAK' }],
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ answer: 'Fix privileged first.', relatedRuleIds: ['SEC-002'] });
    expect(global.fetch.mock.calls[0][1].body).not.toContain('LEAK');

    expect((await me.post(`/api/scans/${s.id}/ai/ask`).send({ question: '' })).status).toBe(422);
  });
});
