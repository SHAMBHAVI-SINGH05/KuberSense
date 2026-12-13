// Two findings are "the same issue" if the rule, resource and container match.
// Line numbers are ignored, because they move whenever the file is edited.
function issueKey(f) {
  return [f.ruleId, f.resourceKind, f.namespace, f.resourceName, f.container || ''].join('|');
}

function compareScans(base, target) {
  const remaining = [...base.findings];
  const unchanged = [];
  let introduced = [];

  // Removes and returns the first finding in `remaining` that passes the test.
  const take = (test) => {
    const i = remaining.findIndex(test);
    return i === -1 ? null : remaining.splice(i, 1)[0];
  };

  // Pass 1: exact matches. Pass 2: same issue with different wording (e.g. "1 replica" → "0 replicas").
  for (const f of target.findings) {
    if (take((b) => issueKey(b) === issueKey(f) && b.description === f.description)) unchanged.push(f);
    else introduced.push(f);
  }
  introduced = introduced.filter((f) => {
    // Several passwords in one container share a key, so for SEC-006 only exact matches count.
    if (f.ruleId === 'SEC-006' || !take((b) => issueKey(b) === issueKey(f))) return true;
    unchanged.push(f);
    return false;
  });

  const scoreDelta = {};
  for (const key of ['overall', 'security', 'reliability', 'cost']) {
    scoreDelta[key] = target.scores[key] - base.scores[key];
  }

  const summary = (s) => ({
    id: s.id, title: s.title, createdAt: s.createdAt, scores: s.scores, severityCounts: s.severityCounts,
    gate: s.gate, cost: { monthlyCost: s.cost.monthlyCost, currency: s.cost.currency, incomplete: s.cost.incomplete },
  });

  return {
    base: summary(base),
    target: summary(target),
    scoreDelta,
    costDelta: Math.round((target.cost.monthlyCost - base.cost.monthlyCost) * 100) / 100,
    fixed: remaining, // in the old scan, no longer in the new one
    introduced,
    unchanged,
  };
}

module.exports = { compareScans };
