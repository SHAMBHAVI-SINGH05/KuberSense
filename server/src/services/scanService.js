const AppError = require('../utils/AppError');
const { parseYaml } = require('./yamlParser');
const { classifyDocuments } = require('./validationService');
const { runRules } = require('../rules');
const { calculateScores, countBySeverity } = require('./scoringService');
const { estimateCost } = require('./costService');
const { maskSecrets } = require('../utils/mask');

const SEVERITY_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3 };

// The whole scan pipeline, as one pure function (no database, no AI):
//   text → parse → classify → rules → scores → cost → mask secrets
// The controller saves the result; tests can call this directly.
function analyzeYaml(source) {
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

  const findings = runRules(resources).sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || (a.line ?? 0) - (b.line ?? 0)
  );

  // Mask secrets in every document, including unsupported ones like Secret.
  const { masked, maskedCount } = maskSecrets(source, [...resources, ...unsupported]);

  return {
    yaml: masked,
    maskedSecretCount: maskedCount,
    resources: resources.map(({ docIndex, kind, name, namespace, line }) => ({ docIndex, kind, name, namespace, line, supported: true })),
    unsupported: unsupported.map(({ docIndex, kind, name, namespace, line }) => ({ docIndex, kind, name, namespace, line, supported: false })),
    warnings: issues,
    findings,
    scores: calculateScores(findings),
    severityCounts: countBySeverity(findings),
    cost: estimateCost(resources),
  };
}

module.exports = { analyzeYaml };
