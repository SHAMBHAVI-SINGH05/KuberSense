// Scoring formula (documented in README). All numbers are configurable.
module.exports = {
  // Points removed from a category score for each finding.
  penalties: { Critical: 30, High: 15, Medium: 7, Low: 2 },

  // One rule can't sink a score on its own: the total penalty from a single
  // rule is capped at (cap multiplier × its highest single penalty).
  // E.g. "missing liveness probe" on 10 containers costs at most 2 × 7 = 14.
  perRuleCapMultiplier: 2,

  // Overall score = weighted average of the three category scores.
  weights: { Security: 0.4, Reliability: 0.35, Cost: 0.25 },

  // If any Critical finding exists, the overall score can't exceed this.
  // A privileged container should never look "healthy" overall.
  criticalOverallCap: 60,

  grades: [
    { min: 90, label: 'Excellent' },
    { min: 75, label: 'Good' },
    { min: 50, label: 'Fair' },
    { min: 0, label: 'Poor' },
  ],
};
