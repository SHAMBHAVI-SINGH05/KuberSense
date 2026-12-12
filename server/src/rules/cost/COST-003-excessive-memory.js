const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');
const { parseMemory, round } = require('../../utils/units');

module.exports = {
  id: 'COST-003',
  category: 'Cost',
  severity: 'Medium',
  title: 'Large memory request',
  appliesTo: WORKLOAD_KINDS,
  impact: 'Requested memory is reserved (and paid for) even when unused.',
  recommendation: 'Check real memory usage and lower the request to typical usage plus headroom.',

  check(resource, config) {
    const hits = [];
    for (const c of getContainers(resource)) {
      const gib = parseMemory(c.container.resources?.requests?.memory);
      if (gib !== null && gib > config.maxMemoryRequestGiB) {
        hits.push({
          path: [...c.path, 'resources', 'requests', 'memory'],
          container: c.name,
          description: `Container "${c.name}" requests ${round(gib)} GiB of memory (threshold: ${config.maxMemoryRequestGiB} GiB). This may be over-provisioned.`,
        });
      }
    }
    return hits;
  },
};
