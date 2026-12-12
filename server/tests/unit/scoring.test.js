const { calculateScores, scoreCategory, countBySeverity } = require('../../src/services/scoringService');
const config = require('../../src/config/scoring');

const f = (ruleId, category, severity) => ({ ruleId, category, severity });

describe('scoreCategory', () => {
  it('is 100 with no findings', () => {
    expect(scoreCategory([], config)).toBe(100);
  });

  it('subtracts the penalty for each severity', () => {
    expect(scoreCategory([f('A', 'Security', 'High')], config)).toBe(85);
    expect(scoreCategory([f('A', 'Security', 'Medium'), f('B', 'Security', 'Low')], config)).toBe(91);
  });

  it('caps the total penalty of one repeated rule', () => {
    // 10 × Medium (7) would be 70, but the cap is 2 × 7 = 14.
    const many = Array.from({ length: 10 }, () => f('REL-002', 'Reliability', 'Medium'));
    expect(scoreCategory(many, config)).toBe(86);
  });

  it('never goes below 0', () => {
    const findings = ['A', 'B', 'C', 'D', 'E'].map((id) => f(id, 'Security', 'Critical'));
    expect(scoreCategory(findings, config)).toBe(0);
  });
});

describe('calculateScores', () => {
  it('returns 100 / Excellent for a clean scan', () => {
    expect(calculateScores([])).toEqual({ overall: 100, reliability: 100, security: 100, cost: 100, grade: 'Excellent' });
  });

  it('weights categories: security 40%, reliability 35%, cost 25%', () => {
    // security 85, reliability 100, cost 100 → 0.4×85 + 35 + 25 = 94
    expect(calculateScores([f('A', 'Security', 'High')]).overall).toBe(94);
  });

  it('caps the overall score when any Critical finding exists', () => {
    // Without the cap: 0.4×70 + 35 + 25 = 88 → capped to 60.
    const scores = calculateScores([f('SEC-002', 'Security', 'Critical')]);
    expect(scores.security).toBe(70);
    expect(scores.overall).toBe(config.criticalOverallCap);
    expect(scores.grade).toBe('Fair');
  });
});

describe('countBySeverity', () => {
  it('counts each severity', () => {
    const counts = countBySeverity([f('A', 'Cost', 'Low'), f('B', 'Cost', 'Low'), f('C', 'Security', 'High')]);
    expect(counts).toEqual({ Critical: 0, High: 1, Medium: 0, Low: 2 });
  });
});
