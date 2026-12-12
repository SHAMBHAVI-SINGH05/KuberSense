const { findPlainTextSecrets } = require('../../utils/secrets');

module.exports = {
  id: 'SEC-006',
  category: 'Security',
  severity: 'High',
  title: 'Possible hard-coded credential',
  appliesTo: ['Deployment', 'StatefulSet', 'Pod', 'ConfigMap'],
  impact: 'Secrets in plain YAML end up in Git history, CI logs and anywhere the file is shared.',
  recommendation:
    'Move the value into a Kubernetes Secret (or an external secret manager) and reference it with valueFrom.secretKeyRef. ' +
    'Rotate the credential if this file was ever committed.',

  check(resource) {
    // The value itself is never put into the finding — only the variable's name.
    return findPlainTextSecrets(resource).map((s) =>
      s.where === 'configmap'
        ? {
            path: s.path,
            severity: 'Medium',
            description: `ConfigMap key "${s.name}" looks like a secret. ConfigMaps are not meant for sensitive data. (Value masked.)`,
          }
        : {
            path: s.path,
            container: s.container,
            description: `Env var "${s.name}" in container "${s.container}" has a literal value that may be a credential. (Value masked.)`,
          }
    );
  },
};
