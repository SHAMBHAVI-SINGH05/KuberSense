const { rules } = require('../../src/rules');
const { readFixture, findingsFrom } = require('../helpers/scan');

const ofRule = (findings, id) => findings.filter((f) => f.ruleId === id);

// Every rule in the registry must have a bad sample (that it flags)
// and a good sample (that it does not flag).
describe.each(rules.map((r) => [r.id, r]))('%s', (id, rule) => {
  it('flags the bad sample', () => {
    const hits = ofRule(findingsFrom(readFixture(`rules/${id}.bad.yaml`)), id);
    expect(hits.length).toBeGreaterThan(0);
    for (const f of hits) {
      expect(f.category).toBe(rule.category);
      expect(f.source).toBe('built-in');
      expect(f.line).toBeGreaterThan(0);
    }
  });

  it('does not flag the good sample', () => {
    expect(ofRule(findingsFrom(readFixture(`rules/${id}.good.yaml`)), id)).toHaveLength(0);
  });
});

describe('finding structure', () => {
  it('has every required field', () => {
    const [f] = findingsFrom(readFixture('rules/SEC-002.bad.yaml')).filter((x) => x.ruleId === 'SEC-002');
    expect(f).toEqual({
      ruleId: 'SEC-002',
      category: 'Security',
      severity: 'Critical',
      title: 'Privileged container',
      description: expect.any(String),
      impact: expect.any(String),
      recommendation: expect.any(String),
      resourceKind: 'Pod',
      resourceName: 'priv',
      namespace: 'default',
      container: 'app',
      yamlPath: 'spec.containers[0].securityContext.privileged',
      line: 10,
      docIndex: 0,
      source: 'built-in',
      autoFixAvailable: false,
    });
  });
});

describe('rule details', () => {
  it('REL-004 points at the image line and treats a missing tag as latest', () => {
    const hits = ofRule(findingsFrom(readFixture('rules/REL-004.bad.yaml')), 'REL-004');
    expect(hits.map((h) => h.line)).toEqual([8, 10]);
    expect(hits[1].description).toMatch(/no tag/);
  });

  it('SEC-001: explicit root is High, unknown user is Medium', () => {
    const hits = ofRule(findingsFrom(readFixture('rules/SEC-001.bad.yaml')), 'SEC-001');
    expect(hits.find((h) => h.container === 'explicit-root').severity).toBe('High');
    expect(hits.find((h) => h.container === 'unknown-user').severity).toBe('Medium');
  });

  it('SEC-005 grades hostPath by how dangerous the path is', () => {
    const hits = ofRule(findingsFrom(readFixture('rules/SEC-005.bad.yaml')), 'SEC-005');
    expect(hits.map((h) => h.severity)).toEqual(['Critical', 'High', 'Medium']);
  });

  it('SEC-006 never includes the secret value in the finding', () => {
    const hits = ofRule(findingsFrom(readFixture('rules/SEC-006.bad.yaml')), 'SEC-006');
    expect(hits).toHaveLength(2); // DB_PASSWORD env var + API_KEY in ConfigMap; LOG_LEVEL ignored
    const text = JSON.stringify(hits);
    expect(text).not.toContain('SuperSecret123!');
    expect(text).not.toContain('abcd-1234-efgh');
  });

  it('COST-001 reports invalid quantities separately from missing ones', () => {
    const hits = ofRule(findingsFrom(readFixture('rules/COST-001.bad.yaml')), 'COST-001');
    expect(hits.map((h) => h.title)).toEqual(['Missing or invalid resource requests', 'Invalid resource quantity']);
  });

  it('REL-001 is context-aware: it ignores Pods and Services', () => {
    const yaml = `apiVersion: v1
kind: Service
metadata: { name: svc }
spec: { ports: [{ port: 80 }] }
---
apiVersion: v1
kind: Pod
metadata: { name: single }
spec:
  containers: [{ name: a, image: "nginx:1.25.3" }]`;
    expect(ofRule(findingsFrom(yaml), 'REL-001')).toHaveLength(0);
  });

  it('REL-001: replicas 0 is Low, missing replicas is Medium', () => {
    const base = (replicas) => `apiVersion: apps/v1
kind: Deployment
metadata: { name: d }
spec:
  ${replicas}
  template:
    spec:
      containers: [{ name: a, image: "nginx:1.25.3" }]`;
    expect(ofRule(findingsFrom(base('replicas: 0')), 'REL-001')[0].severity).toBe('Low');
    expect(ofRule(findingsFrom(base('selector: {}')), 'REL-001')[0].severity).toBe('Medium');
  });
});
