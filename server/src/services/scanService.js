const AppError = require('../utils/AppError');
const { parseYaml } = require('./yamlParser');
const { classifyDocuments } = require('./validationService');
const { rules, runRules } = require('../rules');
const { calculateScores, countBySeverity } = require('./scoringService');
const { estimateCost } = require('./costService');
const { evaluateGate } = require('./gateService');
const { defaults } = require('./settingsService');
const { planFix } = require('./fixCatalog');
const { maskSecrets } = require('../utils/mask');

const SEVERITY_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3 };

// The whole scan pipeline, as one pure function (no database, no AI):
//   text → parse → classify → rules → scores → cost → gate → mask secrets
// The controller saves the result; tests can call this directly.
// `settings` holds the user's limits, prices and disabled rules (see settingsService).
function analyzeYaml(source, settings = defaults) {
  const { documents } = parseYaml(source);                              // 422 if empty/malformed
  const { resources, unsupported, issues } = classifyDocuments(documents);

  if (resources.length === 0) {
    const found = unsupported.map((u) => u.kind);
    throw new AppError(422, 'No supported Kubernetes resources found', [
      {
        message: found.length
          ? `Found only unsupported kinds: ${[...new Set(found)].join(', ')}. Supported: Deployment, Pod, StatefulSet, Service, ConfigMap, Namespace.`
          : 'No document has a valid "kind".',
      },
      ...issues,
    ]);
  }

  const ruleList = rules.filter((r) => !settings.disabledRules.includes(r.id));
  const findings = runRules(resources, { config: settings.thresholds, ruleList })
    .map((f) => ({ ...f, autoFixAvailable: planFix(f, settings.thresholds) !== null }))
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || (a.line ?? 0) - (b.line ?? 0));

  const scores = calculateScores(findings);
  const severityCounts = countBySeverity(findings);
  const cost = estimateCost(resources, settings.pricing);

  // Mask secrets in every document, including ones we don't scan.
  const { masked, maskedCount } = maskSecrets(source, documents);

  const describe = (supported) => ({ docIndex, kind, name, namespace, line }) =>
    ({ docIndex, kind, name, namespace, line, supported });

  return {
    yaml: masked,
    maskedSecretCount: maskedCount,
    resources: resources.map(describe(true)),
    unsupported: unsupported.map(describe(false)),
    warnings: issues,
    findings,
    scores,
    severityCounts,
    cost,
    gate: evaluateGate({ scores, severityCounts, cost }, settings.gate),
    disabledRules: settings.disabledRules,
  };
}

module.exports = { analyzeYaml };
