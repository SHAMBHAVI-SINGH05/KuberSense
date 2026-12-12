const request = require('supertest');
const app = require('../../src/app');
const Scan = require('../../src/models/Scan');
const db = require('../helpers/db');
const { readFixture } = require('../helpers/scan');

jest.setTimeout(30000);

beforeAll(db.connect);
afterEach(async () => {
  await db.clear();
  delete global.fetch;
});
afterAll(db.close);

// Registers a user and returns an agent that keeps their login cookie.
async function loggedInAgent(email = 'owner@example.com') {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Owner', email, password: 'password-123' });
  return agent;
}

const mixedYaml = readFixture('rules/SEC-006.bad.yaml'); // Deployment with a secret + ConfigMap

describe('POST /api/scans', () => {
  it('requires login', async () => {
    const res = await request(app).post('/api/scans').send({ yaml: mixedYaml });
    expect(res.status).toBe(401);
  });

  it('scans YAML, returns findings, scores and cost, and saves it', async () => {
    const agent = await loggedInAgent();
    const res = await agent.post('/api/scans').send({ yaml: mixedYaml, title: 'My app' });

    expect(res.status).toBe(201);
    const { scan } = res.body;
    expect(scan.title).toBe('My app');
    expect(scan.resources.map((r) => r.kind)).toEqual(['Deployment', 'ConfigMap']);
    expect(scan.findings.length).toBeGreaterThan(0);
    expect(scan.findings[0].id).toEqual(expect.any(String));
    expect(scan.scores.overall).toBeGreaterThanOrEqual(0);
    expect(scan.cost.isEstimate).toBe(true);
    expect(await Scan.countDocuments()).toBe(1);
  });

  it('never stores secret values in the database', async () => {
    const agent = await loggedInAgent();
    const res = await agent.post('/api/scans').send({ yaml: mixedYaml });
    const stored = await Scan.findById(res.body.scan.id).lean();
    const everything = JSON.stringify(stored);

    expect(everything).not.toContain('SuperSecret123!');
    expect(everything).not.toContain('abcd-1234-efgh');
    expect(stored.maskedSecretCount).toBe(2);
  });

  it('returns 422 with line/column for malformed YAML', async () => {
    const agent = await loggedInAgent();
    const res = await agent.post('/api/scans').send({ yaml: 'kind: Pod\nmetadata:\n  name: "oops\n' });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe('YAML could not be parsed');
    expect(res.body.error.details[0]).toMatchObject({ line: expect.any(Number), col: expect.any(Number) });
  });

  it('returns 422 for empty YAML', async () => {
    const agent = await loggedInAgent();
    const res = await agent.post('/api/scans').send({ yaml: '   ' });
    expect(res.status).toBe(422);
  });

  it('returns 422 when only unsupported kinds are present, naming them', async () => {
    const agent = await loggedInAgent();
    const res = await agent.post('/api/scans').send({ yaml: 'apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata: { name: web }\n' });
    expect(res.status).toBe(422);
    expect(res.body.error.details[0].message).toMatch(/Ingress/);
  });

  it('reports unsupported kinds alongside supported ones instead of failing', async () => {
    const agent = await loggedInAgent();
    const yaml = `${readFixture('rules/REL-001.good.yaml')}---\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata: { name: web }\n`;
    const res = await agent.post('/api/scans').send({ yaml });
    expect(res.status).toBe(201);
    expect(res.body.scan.unsupported).toEqual([expect.objectContaining({ kind: 'Ingress', supported: false })]);
  });

  it('rejects a wrong file extension with 422', async () => {
    const agent = await loggedInAgent();
    const res = await agent.post('/api/scans').send({ yaml: mixedYaml, source: 'upload', fileName: 'app.txt' });
    expect(res.status).toBe(422);
  });
});

describe('history: list, get, delete', () => {
  it('lists only my scans, newest first, with search and severity filters', async () => {
    const me = await loggedInAgent('me@example.com');
    const other = await loggedInAgent('other@example.com');

    await me.post('/api/scans').send({ yaml: readFixture('rules/SEC-002.bad.yaml'), title: 'Payments prod' }); // has Critical
    await me.post('/api/scans').send({ yaml: readFixture('rules/REL-001.good.yaml'), title: 'Blog' });
    await other.post('/api/scans').send({ yaml: mixedYaml, title: 'Payments other' });

    const all = await me.get('/api/scans');
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);
    expect(all.body.scans.map((s) => s.title)).toEqual(['Blog', 'Payments prod']);
    expect(all.body.scans[0].findings).toBeUndefined(); // list stays light

    const searched = await me.get('/api/scans?search=payments');
    expect(searched.body.scans.map((s) => s.title)).toEqual(['Payments prod']);

    const critical = await me.get('/api/scans?severity=Critical');
    expect(critical.body.scans.map((s) => s.title)).toEqual(['Payments prod']);

    const bad = await me.get('/api/scans?minScore=80&maxScore=10');
    expect(bad.status).toBe(422);
  });

  it('opens and deletes my scan, but returns 404 for someone else\'s', async () => {
    const me = await loggedInAgent('me@example.com');
    const other = await loggedInAgent('other@example.com');
    const { body } = await me.post('/api/scans').send({ yaml: mixedYaml });
    const id = body.scan.id;

    expect((await me.get(`/api/scans/${id}`)).status).toBe(200);
    expect((await other.get(`/api/scans/${id}`)).status).toBe(404);
    expect((await other.delete(`/api/scans/${id}`)).status).toBe(404);
    expect((await me.get('/api/scans/not-a-valid-id')).status).toBe(404);

    expect((await me.delete(`/api/scans/${id}`)).status).toBe(204);
    expect((await me.get(`/api/scans/${id}`)).status).toBe(404);
  });
});

describe('AI endpoints (Groq mocked)', () => {
  function mockGroq(content, status = 200) {
    global.fetch = jest.fn().mockResolvedValue({
      ok: status === 200,
      status,
      json: async () => ({ choices: [{ message: { content } }] }),
    });
  }

  it('generates and stores a summary', async () => {
    const agent = await loggedInAgent();
    const { body } = await agent.post('/api/scans').send({ yaml: mixedYaml });
    mockGroq(JSON.stringify({ summary: 'Two issues.', topRisks: ['Secret in env'], nextSteps: ['Use a Secret'] }));

    const res = await agent.post(`/api/scans/${body.scan.id}/ai/summary`);
    expect(res.status).toBe(200);
    expect(res.body.summary.summary).toBe('Two issues.');

    const saved = await agent.get(`/api/scans/${body.scan.id}`);
    expect(saved.body.scan.ai.summary.summary).toBe('Two issues.');

    // The masked YAML snippet, not the real secret, is what could reach the AI.
    expect(global.fetch.mock.calls[0][1].body).not.toContain('SuperSecret123!');
  });

  it('explains one finding using only the masked YAML', async () => {
    const agent = await loggedInAgent();
    const { body } = await agent.post('/api/scans').send({ yaml: mixedYaml });
    const finding = body.scan.findings.find((f) => f.ruleId === 'SEC-006' && f.resourceKind === 'Deployment');
    mockGroq(JSON.stringify({
      explanation: 'A password is written in the YAML.',
      whyItMatters: 'Anyone with the file can read it.',
      howToFix: 'Use a Secret.',
      exampleYaml: 'valueFrom:\n  secretKeyRef:\n    name: <SECRET_NAME>\n    key: <KEY>',
      caveats: 'Replace placeholders.',
    }));

    const res = await agent.post(`/api/scans/${body.scan.id}/findings/${finding.id}/explain`);
    expect(res.status).toBe(200);
    expect(res.body.explanation.explanation).toMatch(/password/);

    const sent = global.fetch.mock.calls[0][1].body;
    expect(sent).toContain('********');
    expect(sent).not.toContain('SuperSecret123!');
  });

  it('returns 404 for an unknown finding', async () => {
    const agent = await loggedInAgent();
    const { body } = await agent.post('/api/scans').send({ yaml: mixedYaml });
    mockGroq('{}');
    const res = await agent.post(`/api/scans/${body.scan.id}/findings/000000000000000000000000/explain`);
    expect(res.status).toBe(404);
  });

  it('when AI is down, returns a clear 503 and the scan still works', async () => {
    const agent = await loggedInAgent();
    const { body } = await agent.post('/api/scans').send({ yaml: mixedYaml });
    mockGroq('', 429);

    const res = await agent.post(`/api/scans/${body.scan.id}/ai/summary`);
    expect(res.status).toBe(503);
    expect(res.body.error.message).toMatch(/rate limit/);

    const scan = await agent.get(`/api/scans/${body.scan.id}`);
    expect(scan.status).toBe(200);
    expect(scan.body.scan.findings.length).toBeGreaterThan(0);
  });
});
