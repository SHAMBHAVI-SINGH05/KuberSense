const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');

module.exports = {
  id: 'SEC-002',
  category: 'Security',
  severity: 'Critical',
  title: 'Privileged container',
  appliesTo: WORKLOAD_KINDS,
  impact: 'A privileged container has almost full access to the host. Escaping it is close to owning the node.',
  recommendation: 'Remove privileged: true. If specific powers are needed, add only those Linux capabilities (securityContext.capabilities.add).',

  check(resource) {
    return getContainers(resource, { includeInit: true })
      .filter((c) => c.container.securityContext?.privileged === true)
      .map((c) => ({
        path: [...c.path, 'securityContext', 'privileged'],
        container: c.name,
        description: `Container "${c.name}" runs with privileged: true.`,
      }));
  },
};
