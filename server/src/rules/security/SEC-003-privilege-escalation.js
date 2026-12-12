const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');

module.exports = {
  id: 'SEC-003',
  category: 'Security',
  severity: 'High',
  title: 'Privilege escalation allowed',
  appliesTo: WORKLOAD_KINDS,
  impact: 'A process could gain more privileges than its parent (e.g. via setuid binaries).',
  recommendation: 'Set securityContext.allowPrivilegeEscalation: false.',

  check(resource) {
    const hits = [];
    for (const c of getContainers(resource, { includeInit: true })) {
      const sc = c.container.securityContext || {};
      if (sc.privileged === true) continue; // already reported by SEC-002 (privileged implies escalation)

      if (sc.allowPrivilegeEscalation === true) {
        hits.push({
          path: [...c.path, 'securityContext', 'allowPrivilegeEscalation'],
          container: c.name,
          description: `Container "${c.name}" explicitly sets allowPrivilegeEscalation: true.`,
        });
      } else if (sc.allowPrivilegeEscalation === undefined) {
        // Kubernetes defaults this to true, so not setting it is a hardening gap, not a definite issue.
        hits.push({
          path: [...c.path, 'securityContext'],
          container: c.name,
          severity: 'Low',
          description: `Container "${c.name}" does not set allowPrivilegeEscalation (Kubernetes defaults it to true).`,
        });
      }
    }
    return hits;
  },
};
