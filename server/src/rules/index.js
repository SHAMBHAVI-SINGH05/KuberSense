const defaultConfig = require('../config/rules');
const { makeFinding } = require('../utils/finding');

// The rule registry: the ONE place that lists every rule.
// Adding a rule = create a file + add one line here.
const rules = [
  require('./reliability/REL-001-replicas'),
  require('./reliability/REL-002-liveness-probe'),
  require('./reliability/REL-003-readiness-probe'),
  require('./reliability/REL-004-image-tag'),
  require('./reliability/REL-005-resource-limits'),
  require('./security/SEC-001-run-as-root'),
  require('./security/SEC-002-privileged'),
  require('./security/SEC-003-privilege-escalation'),
  require('./security/SEC-004-host-namespaces'),
  require('./security/SEC-005-host-path'),
  require('./security/SEC-006-hardcoded-secrets'),
  require('./cost/COST-001-missing-requests'),
  require('./cost/COST-002-excessive-cpu'),
  require('./cost/COST-003-excessive-memory'),
  require('./cost/COST-004-total-footprint'),
];

// Runs every rule against every resource it applies to.
// Rules are pure functions: same YAML in → same findings out. No AI, no network.
function runRules(resources, { config = defaultConfig, ruleList = rules } = {}) {
  const findings = [];
  for (const resource of resources) {
    for (const rule of ruleList) {
      if (!rule.appliesTo.includes(resource.kind)) continue; // context-aware: e.g. replicas only for Deployments
      for (const hit of rule.check(resource, config)) {
        findings.push(makeFinding(rule, resource, hit));
      }
    }
  }
  return findings;
}

module.exports = { rules, runRules };
