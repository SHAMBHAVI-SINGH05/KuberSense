const { pathToString } = require('./k8s');

const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const CATEGORIES = ['Reliability', 'Security', 'Cost'];

// Builds a finding in ONE consistent shape. Rules only return the parts that
// vary (path, description, maybe a different severity); everything else comes
// from the rule's definition and the resource.
function makeFinding(rule, resource, hit) {
  return {
    ruleId: rule.id,
    category: rule.category,
    severity: hit.severity || rule.severity,
    title: hit.title || rule.title,
    description: hit.description,
    impact: hit.impact || rule.impact,
    recommendation: hit.recommendation || rule.recommendation,
    resourceKind: resource.kind,
    resourceName: resource.name,
    namespace: resource.namespace,
    container: hit.container || null,
    yamlPath: pathToString(hit.path),
    line: resource.lineOf(hit.path),
    docIndex: resource.docIndex,
    source: 'built-in',
    autoFixAvailable: Boolean(rule.autoFixAvailable),
  };
}

module.exports = { makeFinding, SEVERITIES, CATEGORIES };
