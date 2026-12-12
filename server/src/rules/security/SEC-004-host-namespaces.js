const { getPodSpec, WORKLOAD_KINDS } = require('../../utils/k8s');

const FIELDS = {
  hostNetwork: 'shares the node\'s network (can see/bind host ports and sniff traffic)',
  hostPID: 'can see and signal every process on the node',
  hostIPC: 'shares the node\'s inter-process communication (shared memory)',
};

module.exports = {
  id: 'SEC-004',
  category: 'Security',
  severity: 'High',
  title: 'Pod shares host namespaces',
  appliesTo: WORKLOAD_KINDS,
  impact: 'Breaks the isolation between the pod and the node.',
  recommendation: 'Remove hostNetwork/hostPID/hostIPC unless this is a trusted system component (e.g. a CNI or monitoring agent).',

  check(resource) {
    const pod = getPodSpec(resource);
    if (!pod) return [];
    return Object.entries(FIELDS)
      .filter(([field]) => pod.spec[field] === true)
      .map(([field, meaning]) => ({
        path: [...pod.path, field],
        description: `${field}: true — the pod ${meaning}.`,
      }));
  },
};
