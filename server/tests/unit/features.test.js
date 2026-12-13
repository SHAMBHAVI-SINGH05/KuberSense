const { analyzeYaml } = require('../../src/services/scanService');
const { listFixes, previewFixes } = require('../../src/services/fixService');
const { compareScans } = require('../../src/services/compareService');
const { evaluateGate } = require('../../src/services/gateService');
const { defaults } = require('../../src/services/settingsService');
const { rules } = require('../../src/rules');
const examples = require('../../src/rules/examples');
const { findingsFrom } = require('../helpers/scan');

// Like a saved scan: every finding has an id.
function scanOf(source, settings) {
  const result = analyzeYaml(source, settings);
  result.findings = result.findings.map((f, i) => ({ ...f, id: String(i) }));
  return result;
}

const RISKY = `# my app
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1 # only one
  template:
    spec:
      hostNetwork: true
      containers:
        - name: web
          image: nginx:latest
          env:
            - name: DB_PASSWORD
              value: hunter2
        - name: helper
          image: busybox:1.36
          securityContext:
            privileged: true
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  ports:
    - port: 80
`;

describe('rule examples shown in the Rules Library', () => {
  const indent = (text, n) => text.replace(/^/gm, ' '.repeat(n));
  const wrap = ({ scope, replicas = 2 }, text) => `apiVersion: apps/v1
kind: Deployment
metadata: { name: d }
spec:
${scope === 'workload' ? indent(text, 2) : `  replicas: ${replicas}`}
  template:
    spec:
${scope === 'pod' ? indent(text, 6) : ''}
      containers:
        - name: c
${scope === 'container' ? indent(text, 10) : ''}
`;

  it.each(rules.map((r) => r.id))('%s: bad example triggers it, good one does not', (id) => {
    const ex = examples[id];
    const hits = (text) => findingsFrom(wrap(ex, text)).filter((f) => f.ruleId === id);
    expect(hits(ex.bad).length).toBeGreaterThan(0);
    expect(hits(ex.good)).toHaveLength(0);
  });
});

describe('Fix Studio', () => {
  const scan = scanOf(RISKY);
  const { fixable, manual } = listFixes(scan, defaults);

  it('separates fixable findings from ones that need a person', () => {
    expect(new Set(fixable.map((f) => f.ruleId))).toEqual(new Set(['REL-001', 'SEC-001', 'SEC-002', 'SEC-003', 'SEC-004', 'SEC-006']));
    expect(manual.map((f) => f.ruleId)).toEqual(expect.arrayContaining(['REL-002', 'REL-003', 'REL-004', 'REL-005', 'COST-001']));
    expect(manual.every((f) => f.reason)).toBe(true);
    expect(fixable.length + manual.length).toBe(scan.findings.length);
  });

  it('applies every fix, keeps comments, and really removes the findings', () => {
    const result = previewFixes(scan, fixable.map((f) => f.findingId), defaults);
    expect(result.after).toContain('# my app');
    expect(result.after).toContain('# only one');
    expect(result.after).toContain('replicas: 2');
    expect(result.after).not.toContain('hostNetwork');
    expect(result.after).toContain('name: web-secrets');
    expect(result.after).toContain('kind: Service');

    const fixedRules = fixable.map((f) => f.ruleId);
    expect(result.remaining.filter((f) => fixedRules.includes(f.ruleId))).toHaveLength(0);
    expect(result.afterResult.scores.overall).toBeGreaterThan(result.beforeResult.scores.overall);
  });

  it('applies only what was chosen', () => {
    const one = fixable.find((f) => f.ruleId === 'SEC-004');
    const { before, after } = previewFixes(scan, [one.findingId], defaults);
    const removed = before.split('\n').filter((line) => !after.split('\n').includes(line));
    expect(removed).toEqual(['      hostNetwork: true']);
  });

  it('refuses findings that have no automatic fix', () => {
    const m = manual.find((f) => f.ruleId === 'REL-002');
    expect(() => previewFixes(scan, [m.findingId], defaults)).toThrow(/no automatic fix/);
  });

  it('never guesses: StatefulSet replicas and runAsUser: 0 are manual', () => {
    const source = RISKY.replace('kind: Deployment', 'kind: StatefulSet').replace('privileged: true', 'runAsUser: 0');
    const s = scanOf(source);
    const fixes = listFixes(s, defaults).fixable;
    expect(fixes.some((f) => f.ruleId === 'REL-001')).toBe(false);
    expect(fixes.some((f) => f.ruleId === 'SEC-001' && f.container === 'helper')).toBe(false);
  });

  it('fails with a clear message when a shared (alias) value makes editing unsafe', () => {
    const source = RISKY.replace('value: hunter2', 'value: &p hunter2').replace('image: busybox:1.36', 'image: busybox:1.36\n          env:\n            - { name: OTHER, value: *p }');
    const s = scanOf(source);
    const fix = listFixes(s, defaults).fixable.find((f) => f.ruleId === 'SEC-006');
    expect(() => previewFixes(s, [fix.findingId], defaults)).toThrow(/could not be applied safely/);
  });
});

describe('compareScans', () => {
  const base = scanOf(RISKY);

  it('finds fixed, new and unchanged issues even when lines move', () => {
    const target = scanOf(`# extra line\n${RISKY}`.replace('      hostNetwork: true\n', '      hostPID: true\n').replace('nginx:latest', 'nginx:1.27.3'));
    const result = compareScans(base, target);
    expect(result.fixed.map((f) => f.ruleId)).toEqual(['REL-004']);
    expect(result.introduced).toHaveLength(0); // still "shares host namespaces"
    expect(result.unchanged.length).toBe(target.findings.length);
    expect(result.scoreDelta.reliability).toBeGreaterThan(0);
  });

  it('comparing with a worse file reports new issues', () => {
    const better = scanOf(RISKY.replace('      hostNetwork: true\n', ''));
    expect(compareScans(better, base).introduced.map((f) => f.ruleId)).toEqual(['SEC-004']);
  });
});

describe('policies', () => {
  it('uses the user\'s limits and skips switched-off rules', () => {
    const settings = { ...defaults, thresholds: { ...defaults.thresholds, minReplicas: 1 }, disabledRules: ['SEC-002'] };
    const ids = analyzeYaml(RISKY, settings).findings.map((f) => f.ruleId);
    expect(ids).not.toContain('REL-001');
    expect(ids).not.toContain('SEC-002');
    expect(ids).toContain('SEC-004');
  });

  const good = {
    scores: { overall: 90 }, severityCounts: { Critical: 0, High: 1, Medium: 0, Low: 0 },
    cost: { monthlyCost: 50, incomplete: false },
  };
  const gate = { minScore: 70, blockCritical: true, blockHigh: false, maxMonthlyCost: null };

  it.each([
    ['passes a healthy scan', good, gate, true],
    ['fails a low score', { ...good, scores: { overall: 69 } }, gate, false],
    ['fails a critical issue', { ...good, severityCounts: { ...good.severityCounts, Critical: 1 } }, gate, false],
    ['fails a high issue only when asked to', good, { ...gate, blockHigh: true }, false],
    ['passes within budget', good, { ...gate, maxMonthlyCost: 50 }, true],
    ['fails over budget', good, { ...gate, maxMonthlyCost: 49 }, false],
    ['fails the budget check when the cost is unknown', { ...good, cost: { monthlyCost: 1, incomplete: true } }, { ...gate, maxMonthlyCost: 50 }, false],
  ])('gate %s', (_, result, config, passed) => {
    expect(evaluateGate(result, config).passed).toBe(passed);
  });
});
