const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');

module.exports = {
  id: 'REL-005',
  category: 'Reliability',
  severity: 'Medium',
  title: 'Missing CPU/memory limits',
  appliesTo: WORKLOAD_KINDS,
  impact: 'Without limits one container can use all CPU/memory on a node and starve or crash its neighbours.',
  recommendation: 'Set resources.limits.cpu and resources.limits.memory based on observed usage (start near the requests and adjust).',

  check(resource) {
    const hits = [];
    for (const c of getContainers(resource, { includeInit: true })) {
      const limits = c.container.resources?.limits || {};
      const missing = ['cpu', 'memory'].filter((k) => limits[k] === undefined || limits[k] === null || limits[k] === '');
      if (missing.length > 0) {
        hits.push({
          path: [...c.path, 'resources'],
          container: c.name,
          description: `Container "${c.name}" has no ${missing.join(' or ')} limit.`,
        });
      }
    }
    return hits;
  },
};
