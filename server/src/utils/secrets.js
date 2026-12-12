const { getContainers, isObject } = require('./k8s');

// Detects names that usually hold secrets, e.g. DB_PASSWORD, API_KEY, authToken.
// It is a heuristic: findings say "possible" secret, never "definitely".
const SECRET_NAME = /(pass(word|wd)?|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|credential|auth)/i;

const MASK = '********';

function looksLikeSecretName(name) {
  return typeof name === 'string' && SECRET_NAME.test(name);
}

// Finds values in a resource that are probably secrets written in plain text.
// Returns [{ path, name, where }] — never the value itself.
//  - container env vars with a secret-like name and a literal `value`
//    (env vars using `valueFrom: secretKeyRef` are the correct way and are ignored)
//  - ConfigMap data keys with a secret-like name
//  - every value in a Secret (Secret is not scanned, but its values must never be stored)
function findPlainTextSecrets(resource) {
  const found = [];
  const { kind, data } = resource;

  for (const c of getContainers(resource, { includeInit: true })) {
    if (!Array.isArray(c.container.env)) continue;
    c.container.env.forEach((envVar, i) => {
      if (!isObject(envVar)) return;
      const hasLiteral = envVar.value !== undefined && envVar.value !== null && String(envVar.value) !== '';
      if (hasLiteral && looksLikeSecretName(envVar.name)) {
        found.push({ path: [...c.path, 'env', i, 'value'], name: envVar.name, container: c.name, containerPath: c.path, where: 'env' });
      }
    });
  }

  if (kind === 'ConfigMap' && isObject(data.data)) {
    for (const key of Object.keys(data.data)) {
      if (looksLikeSecretName(key)) found.push({ path: ['data', key], name: key, where: 'configmap' });
    }
  }

  if (kind === 'Secret') {
    for (const field of ['data', 'stringData']) {
      if (!isObject(data[field])) continue;
      for (const key of Object.keys(data[field])) found.push({ path: [field, key], name: key, where: 'secret' });
    }
  }

  return found;
}

module.exports = { looksLikeSecretName, findPlainTextSecrets, MASK };
