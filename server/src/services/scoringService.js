const defaultConfig = require('../config/scoring');

// Score for ONE category (0–100): start at 100 and subtract penalties.
// Findings from the same rule are grouped, and each rule's total penalty is
// capped, so one repeated issue can't push the score to 0 on its own.
function scoreCategory(findings, cfg) {
  const byRule = new Map();
  for (const f of findings) {
    if (!byRule.has(f.ruleId)) byRule.set(f.ruleId, []);
    byRule.get(f.ruleId).push(cfg.penalties[f.severity] ?? 0);
  }

  let totalPenalty = 0;
  for (const penalties of byRule.values()) {
    const sum = penalties.reduce((a, b) => a + b, 0);
    const cap = Math.max(...penalties) * cfg.perRuleCapMultiplier;
    totalPenalty += Math.min(sum, cap);
  }
  return Math.max(0, 100 - totalPenalty);
}

function gradeFor(score, cfg) {
  return cfg.grades.find((g) => score >= g.min).label;
}

// Returns { overall, reliability, security, cost, grade }.
function calculateScores(findings, cfg = defaultConfig) {
  const of = (category) => findings.filter((f) => f.category === category);

  const reliability = scoreCategory(of('Reliability'), cfg);
  const security = scoreCategory(of('Security'), cfg);
  const cost = scoreCategory(of('Cost'), cfg);

  let overall = Math.round(
    security * cfg.weights.Security + reliability * cfg.weights.Reliability + cost * cfg.weights.Cost
  );
  if (findings.some((f) => f.severity === 'Critical')) {
    overall = Math.min(overall, cfg.criticalOverallCap);
  }

  return { overall, reliability, security, cost, grade: gradeFor(overall, cfg) };
}

function countBySeverity(findings) {
  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const f of findings) counts[f.severity] += 1;
  return counts;
}

module.exports = { calculateScores, scoreCategory, countBySeverity };
