const { getPodSpec, isObject, WORKLOAD_KINDS } = require('../../utils/k8s');

// Mounting these gives control over the node itself.
const CRITICAL_PATHS = [
  '/',
  '/var/run/docker.sock',
  '/run/docker.sock',
  '/var/run/containerd/containerd.sock',
  '/run/containerd/containerd.sock',
];
// System folders: reading/writing them exposes credentials or node configuration.
const SENSITIVE_PREFIXES = ['/etc', '/proc', '/sys', '/root', '/boot', '/dev', '/var/lib/kubelet', '/var/run', '/run'];

function classify(path) {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path; // drop trailing slash
  if (CRITICAL_PATHS.includes(p)) return 'Critical';
  if (SENSITIVE_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`))) return 'High';
  return 'Medium';
}

module.exports = {
  id: 'SEC-005',
  category: 'Security',
  severity: 'Medium',
  title: 'hostPath volume mounted',
  appliesTo: WORKLOAD_KINDS,
  impact: 'hostPath gives the pod direct access to the node\'s filesystem; sensitive paths can lead to a full node takeover.',
  recommendation: 'Use a PersistentVolumeClaim, emptyDir or ConfigMap instead. If hostPath is unavoidable, mount a narrow path with readOnly: true.',

  check(resource) {
    const pod = getPodSpec(resource);
    if (!pod || !Array.isArray(pod.spec.volumes)) return [];

    const hits = [];
    pod.spec.volumes.forEach((vol, i) => {
      if (!isObject(vol) || !isObject(vol.hostPath) || typeof vol.hostPath.path !== 'string') return;
      const severity = classify(vol.hostPath.path);
      hits.push({
        path: [...pod.path, 'volumes', i, 'hostPath'],
        severity,
        title: severity === 'Medium' ? 'hostPath volume mounted' : 'Risky hostPath volume',
        description: `Volume "${vol.name || i}" mounts host path "${vol.hostPath.path}".`,
      });
    });
    return hits;
  },
};

module.exports.classify = classify;
