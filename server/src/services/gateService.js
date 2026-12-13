// The "deploy gate": turns a scan result into a clear PASS or FAIL using the
// limits the user chose on the Policies page. Same idea as a quality gate in CI.
function evaluateGate({ scores, severityCounts, cost }, gate) {
  const checks = [
    {
      name: 'Minimum health score',
      passed: scores.overall >= gate.minScore,
      detail: `Score ${scores.overall}, required ${gate.minScore}`,
    },
  ];

  if (gate.blockCritical) {
    checks.push({
      name: 'No critical issues',
      passed: severityCounts.Critical === 0,
      detail: `${severityCounts.Critical} critical found`,
    });
  }
  if (gate.blockHigh) {
    checks.push({
      name: 'No high issues',
      passed: severityCounts.High === 0,
      detail: `${severityCounts.High} high found`,
    });
  }
  if (gate.maxMonthlyCost !== null && gate.maxMonthlyCost !== undefined) {
    // If requests are missing, the real cost is unknown, so we can't promise it is within budget.
    checks.push({
      name: 'Within monthly budget',
      passed: !cost.incomplete && cost.monthlyCost <= gate.maxMonthlyCost,
      detail: cost.incomplete
        ? 'Cost is incomplete: some containers have no resource requests'
        : `Estimated $${cost.monthlyCost.toFixed(2)}, budget $${gate.maxMonthlyCost.toFixed(2)}`,
    });
  }

  return { passed: checks.every((c) => c.passed), checks };
}

module.exports = { evaluateGate };
