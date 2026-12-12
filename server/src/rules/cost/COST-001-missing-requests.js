const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');
const { parseCpu, parseMemory } = require('../../utils/units');

module.exports = {
  id: 'COST-001',
  category: 'Cost',
  severity: 'Medium',
  title: 'Missing or invalid resource requests',
  appliesTo: WORKLOAD_KINDS,
  impact: 'Without requests the scheduler can\'t plan capacity, nodes get over-packed, and cost can\'t be estimated.',
  recommendation: 'Set resources.requests.cpu and resources.requests.memory to the container\'s typical usage (e.g. cpu: 250m, memory: 256Mi — adjust to real metrics).',

  check(resource) {
    const hits = [];
    for (const c of getContainers(resource)) {
      const requests = c.container.resources?.requests || {};
      const missing = [];
      const invalid = [];

      if (requests.cpu === undefined || requests.cpu === null || requests.cpu === '') missing.push('cpu');
      else if (parseCpu(requests.cpu) === null) invalid.push(`cpu "${requests.cpu}"`);

      if (requests.memory === undefined || requests.memory === null || requests.memory === '') missing.push('memory');
      else if (parseMemory(requests.memory) === null) invalid.push(`memory "${requests.memory}"`);

      if (missing.length > 0) {
        hits.push({
          path: [...c.path, 'resources'],
          container: c.name,
          description: `Container "${c.name}" has no ${missing.join(' or ')} request.`,
        });
      }
      if (invalid.length > 0) {
        hits.push({
          path: [...c.path, 'resources', 'requests'],
          container: c.name,
          title: 'Invalid resource quantity',
          description: `Container "${c.name}" has an invalid ${invalid.join(' and ')} request.`,
          recommendation: 'Use Kubernetes quantities, e.g. cpu: 500m or 1, memory: 512Mi or 1Gi.',
        });
      }
    }
    return hits;
  },
};
