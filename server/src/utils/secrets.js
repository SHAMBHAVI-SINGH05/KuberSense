const { getContainers, isObject } = require('./k8s');

// Detects names that usually hold secrets, e.g. DB_PASSWORD, API_KEY, authToken.
// It is a heuristic: findings say "possible" secret, never "definitely".
const SECRET_NAME = /(pass(word|wd)?|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|credential|auth(?!or))/i;

// Names that only POINT to a secret or configure one: SECRET_NAME, TOKEN_TTL, passwordFile...
const NOT_A_SECRET = /([_.-](name|file|path|dir|ttl|url|uri|enabled|endpoint|host|port|ref)$)/i;
const NOT_A_SECRET_CAMEL = /[a-z](Name|File|Path|Url|Ref|Enabled)$/;

const MASK = '********';

function looksLikeSecretName(name) {
  return typeof name === 'string' && SECRET_NAME.test(name) && !NOT_A_SECRET.test(name) && !NOT_A_SECRET_CAMEL.test(name);
}

// A value worth hiding: not empty, not true/false, and not a reference such as $(DB_PASS).
function isLiteralSecretValue(value) {
  if (value === undefined || value === null || typeof value === 'boolean') return false;
  const text = String(value).trim();
  return text !== '' && !/^(true|false)$/i.test(text) && !/^\$[({][^)}]*[)}]$/.test(text);
}

// The password part of a URL: postgres://user:PASSWORD@host
const URL_PASSWORD = /([a-z][a-z0-9+.-]*:\/\/[^\s:@/"']*:)([^\s"'/]+)(?=@)/gi;
// A command option with its value: --password=VALUE or --password VALUE
const FLAG_WITH_VALUE = /(--?([a-z][\w-]*)[= ]["']?)([^\s"']+)/gi;

// Finds secrets INSIDE a longer text. Returns positions [{ start, end }], never the values.
function findInlineSecrets(text) {
  const found = [];
  for (const m of text.matchAll(URL_PASSWORD)) {
    if (!isLiteralSecretValue(m[2])) continue;
    found.push({ start: m.index + m[1].length, end: m.index + m[0].length });
  }
  for (const m of text.matchAll(FLAG_WITH_VALUE)) {
    if (!looksLikeSecretName(m[2]) || m[3].startsWith('-') || !isLiteralSecretValue(m[3])) continue;
    found.push({ start: m.index + m[1].length, end: m.index + m[0].length });
  }
  return found;
}

// True for "--password" on its own: the value is then the NEXT item of the args list.
function isSecretFlag(text) {
  const m = typeof text === 'string' && text.match(/^--?([a-z][\w-]*)$/i);
  return Boolean(m) && looksLikeSecretName(m[1]);
}

// Finds values in a scanned resource that are probably secrets written in plain text.
// Used by rule SEC-006. Returns [{ path, name, where }] — never the value itself.
function findPlainTextSecrets(resource) {
  const found = [];
  const { kind, data } = resource;

  for (const c of getContainers(resource, { includeInit: true })) {
    const base = { container: c.name };

    if (Array.isArray(c.container.env)) {
      c.container.env.forEach((envVar, i) => {
        if (!isObject(envVar) || !isLiteralSecretValue(envVar.value)) return;
        const path = [...c.path, 'env', i, 'value'];
        if (looksLikeSecretName(envVar.name)) found.push({ ...base, path, name: envVar.name, where: 'env' });
        else if (findInlineSecrets(String(envVar.value)).length > 0) found.push({ ...base, path, name: envVar.name, where: 'env-inline' });
      });
    }

    for (const field of ['command', 'args']) {
      const list = c.container[field];
      if (!Array.isArray(list)) continue;
      list.forEach((item, i) => {
        const next = list[i + 1];
        const valueIsNext = isSecretFlag(item) && isLiteralSecretValue(next) && !String(next).startsWith('-');
        if (valueIsNext) found.push({ ...base, path: [...c.path, field, i + 1], name: item, where: 'args' });
        else if (typeof item === 'string' && findInlineSecrets(item).length > 0) {
          found.push({ ...base, path: [...c.path, field, i], name: field, where: 'args' });
        }
      });
    }
  }

  if (kind === 'ConfigMap' && isObject(data.data)) {
    for (const [key, value] of Object.entries(data.data)) {
      const suspicious = looksLikeSecretName(key)
        ? isLiteralSecretValue(value)
        : typeof value === 'string' && findInlineSecrets(value).length > 0;
      if (suspicious) found.push({ path: ['data', key], name: key, where: 'configmap' });
    }
  }

  return found;
}

module.exports = {
  MASK,
  looksLikeSecretName,
  isLiteralSecretValue,
  isSecretFlag,
  findInlineSecrets,
  findPlainTextSecrets,
};
