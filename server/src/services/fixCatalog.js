// Every automatic fix KubeSense can make, one entry per rule.
//
//  level "safe"   → a hardening setting that rarely affects a normal app
//  level "review" → correct in general, but the user must check it suits their app
//
// Anything that needs a guess (health-check paths, CPU values, image versions) is
// deliberately NOT here; it is listed in MANUAL_REASONS instead.

// "spec.containers[0].env" → ['spec', 'containers', 0, 'env']
function parsePath(text) {
  return (text.match(/\[\d+\]|[^.[\]]+/g) || []).map((s) => (s[0] === '[' ? Number(s.slice(1, -1)) : s));
}

// The part of the path up to the container: "spec.containers[0].image" → "spec.containers[0]"
function containerPath(finding) {
  const m = finding.yamlPath?.match(/^.*?(?:initContainers|containers)\[\d+\]/);
  return m ? parsePath(m[0]) : null;
}

// Sets fields in container.securityContext, creating it if it is missing or empty.
function setSecurityContext(doc, path, fields) {
  const target = [...path, 'securityContext'];
  if (doc.getIn(target) === undefined || doc.getIn(target) === null) doc.setIn(target, doc.createNode({}));
  for (const [key, value] of Object.entries(fields)) doc.setIn([...target, key], value);
}

const FIXES = {
  'REL-001': (f, thresholds) => {
    // Stateful apps may not support copies, and 0 replicas is usually on purpose.
    if (f.resourceKind !== 'Deployment' || f.severity === 'Low') return null;
    return {
      level: 'review',
      change: `Set spec.replicas to ${thresholds.minReplicas}`,
      note: 'Check that the app can run as several copies (no local files or in-memory sessions). Cost increases with each replica.',
      apply: (doc) => doc.setIn(['spec', 'replicas'], thresholds.minReplicas),
    };
  },

  'SEC-001': (f) => {
    const path = containerPath(f);
    if (!path || f.description.includes('runAsUser: 0')) return null; // a working user ID can't be guessed
    return {
      level: 'review',
      change: 'Set runAsNonRoot: true',
      note: 'Kubernetes will refuse to start the container if its image runs as root. Test it first.',
      apply: (doc) => setSecurityContext(doc, path, { runAsNonRoot: true }),
    };
  },

  'SEC-002': (f) => {
    const path = containerPath(f);
    if (!path) return null;
    return {
      level: 'review',
      change: 'Turn off privileged mode and privilege escalation',
      note: 'Software that manages the node itself may stop working.',
      apply: (doc) => setSecurityContext(doc, path, { privileged: false, allowPrivilegeEscalation: false }),
    };
  },

  'SEC-003': (f) => {
    const path = containerPath(f);
    if (!path) return null;
    return {
      level: 'safe',
      change: 'Set allowPrivilegeEscalation: false',
      note: 'Only affects programs that need to gain extra privileges, such as sudo.',
      apply: (doc) => setSecurityContext(doc, path, { allowPrivilegeEscalation: false }),
    };
  },

  'SEC-004': (f) => {
    const path = parsePath(f.yamlPath);
    return {
      level: 'review',
      change: `Remove ${path[path.length - 1]}`,
      note: 'Networking and monitoring agents sometimes need this.',
      apply: (doc) => doc.deleteIn(path),
    };
  },

  'SEC-006': (f) => {
    const path = parsePath(f.yamlPath);
    const isEnvValue = path[path.length - 1] === 'value' && path[path.length - 3] === 'env';
    if (!isEnvValue) return null; // args and ConfigMaps need a change in the app itself
    const secretName = `${f.resourceName}-secrets`;
    return {
      level: 'review',
      change: `Read the value from a Secret named "${secretName}"`,
      note: `Create the Secret "${secretName}" in the cluster before deploying, and change the exposed password.`,
      apply: (doc) => {
        const envVar = path.slice(0, -1);
        const key = doc.getIn([...envVar, 'name']);
        doc.deleteIn(path);
        doc.setIn([...envVar, 'valueFrom'], doc.createNode({ secretKeyRef: { name: secretName, key } }));
      },
    };
  },
};

const MANUAL_REASONS = {
  'REL-001': 'Only you know whether this workload can safely run as several copies.',
  'REL-002': 'Needs your app\'s real health-check path and port.',
  'REL-003': 'Needs your app\'s real readiness path and port.',
  'REL-004': 'Only you know which image version you have tested.',
  'REL-005': 'Limits should come from real usage measurements.',
  'SEC-001': 'Needs a user ID that your image supports.',
  'SEC-005': 'Needs a different kind of storage, which depends on your data.',
  'SEC-006': 'The app must be changed to read this value from a Secret.',
  'COST-001': 'Requests should come from real usage measurements.',
  'COST-002': 'Check real CPU usage before lowering this.',
  'COST-003': 'Check real memory usage before lowering this.',
  'COST-004': 'Depends on how much traffic the app must handle.',
};

// The fix for one finding: { level, change, note, apply(doc) }, or null if a person must decide.
function planFix(finding, thresholds) {
  return FIXES[finding.ruleId]?.(finding, thresholds) ?? null;
}

function manualReason(finding) {
  return MANUAL_REASONS[finding.ruleId] || 'Needs a decision from you.';
}

module.exports = { planFix, manualReason, parsePath };
