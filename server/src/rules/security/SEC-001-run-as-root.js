const { getContainers, getPodSpec, WORKLOAD_KINDS } = require('../../utils/k8s');

module.exports = {
  id: 'SEC-001',
  category: 'Security',
  severity: 'Medium',
  title: 'Container may run as root',
  appliesTo: WORKLOAD_KINDS,
  impact: 'If the process is compromised, running as root gives an attacker far more power inside the container and on a weakly isolated node.',
  recommendation: 'Set securityContext.runAsNonRoot: true and a non-zero runAsUser (e.g. 10001), and make sure the image supports it.',

  check(resource) {
    const podSc = getPodSpec(resource)?.spec.securityContext || {};
    const hits = [];

    for (const c of getContainers(resource, { includeInit: true })) {
      const sc = c.container.securityContext || {};
      // Container settings override pod-level settings.
      const runAsNonRoot = sc.runAsNonRoot ?? podSc.runAsNonRoot;
      const runAsUser = sc.runAsUser ?? podSc.runAsUser;

      if (runAsUser === 0 || runAsNonRoot === false) {
        hits.push({
          path: [...c.path, 'securityContext'],
          container: c.name,
          severity: 'High',
          title: 'Container runs as root',
          description: `Container "${c.name}" is explicitly configured to run as root (${runAsUser === 0 ? 'runAsUser: 0' : 'runAsNonRoot: false'}).`,
        });
      } else if (runAsNonRoot !== true && !(Number.isInteger(runAsUser) && runAsUser > 0)) {
        // Not set at all: the image decides. Many images default to root, but not all —
        // so this is "may", with Medium severity.
        hits.push({
          path: [...c.path, 'securityContext'],
          container: c.name,
          description: `Container "${c.name}" does not set runAsNonRoot or a non-root runAsUser; it runs as whatever user the image defaults to (often root).`,
        });
      }
    }
    return hits;
  },
};
