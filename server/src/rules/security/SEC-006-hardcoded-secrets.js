const { findPlainTextSecrets } = require('../../utils/secrets');

// The value itself is never put into the finding — only the variable's name.
const DESCRIBE = {
  env: (s) => `Env var "${s.name}" in container "${s.container}" has a literal value that may be a credential. (Value masked.)`,
  'env-inline': (s) => `Env var "${s.name}" in container "${s.container}" contains a password inside its value. (Password masked.)`,
  args: (s) => `A ${s.name.startsWith('-') ? `"${s.name}" option` : `"${s.name}" entry`} of container "${s.container}" may contain a credential. (Value masked.)`,
  configmap: (s) => `ConfigMap key "${s.name}" looks like it holds a secret. ConfigMaps are not meant for sensitive data. (Value masked.)`,
};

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
    return findPlainTextSecrets(resource).map((s) => ({
      path: s.path,
      container: s.container,
      description: DESCRIBE[s.where](s),
      ...(s.where === 'configmap' && { severity: 'Medium' }),
    }));
  },
};
