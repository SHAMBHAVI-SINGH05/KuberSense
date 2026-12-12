module.exports = {
  id: 'REL-001',
  category: 'Reliability',
  severity: 'Medium',
  title: 'Insufficient replicas',
  appliesTo: ['Deployment', 'StatefulSet'],
  impact: 'With a single pod, any crash, node failure or rolling update causes downtime.',
  recommendation: 'Set spec.replicas to at least 2 (3 for production) so traffic survives a pod failure.',

  check(resource, config) {
    const replicas = resource.data.spec?.replicas;

    if (replicas === undefined || replicas === null) {
      return [{ path: ['spec'], description: 'spec.replicas is not set, so Kubernetes runs only 1 pod.' }];
    }
    if (!Number.isInteger(replicas)) return [];
    if (replicas === 0) {
      return [{
        path: ['spec', 'replicas'],
        severity: 'Low',
        description: 'spec.replicas is 0: the workload is scaled down and serves no traffic.',
      }];
    }
    if (replicas < config.minReplicas) {
      return [{ path: ['spec', 'replicas'], description: `Only ${replicas} replica(s); at least ${config.minReplicas} recommended.` }];
    }
    return [];
  },
};
