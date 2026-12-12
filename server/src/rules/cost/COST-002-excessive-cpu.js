const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');
const { parseCpu } = require('../../utils/units');

module.exports = {
  id: 'COST-002',
  category: 'Cost',
  severity: 'Medium',
  title: 'Large CPU request',
  appliesTo: WORKLOAD_KINDS,
  impact: 'Requested CPU is reserved (and paid for) even when unused.',
  recommendation: 'Check real CPU usage (e.g. kubectl top / monitoring) and lower the request to typical usage plus headroom.',

  check(resource, config) {
    const hits = [];
    for (const c of getContainers(resource)) {
      const cores = parseCpu(c.container.resources?.requests?.cpu);
      if (cores !== null && cores > config.maxCpuRequestCores) {
        hits.push({
          path: [...c.path, 'resources', 'requests', 'cpu'],
          container: c.name,
          description: `Container "${c.name}" requests ${cores} CPU cores (threshold: ${config.maxCpuRequestCores}). This may be over-provisioned.`,
        });
      }
    }
    return hits;
  },
};
