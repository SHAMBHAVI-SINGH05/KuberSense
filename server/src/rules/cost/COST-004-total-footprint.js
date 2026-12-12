const { getContainers, getReplicas } = require('../../utils/k8s');
const { parseCpu, parseMemory, round } = require('../../utils/units');

module.exports = {
  id: 'COST-004',
  category: 'Cost',
  severity: 'Low',
  title: 'Large total resource footprint',
  appliesTo: ['Deployment', 'StatefulSet'],
  impact: 'Requests multiplied by replicas reserve a lot of cluster capacity; small per-pod savings add up.',
  recommendation: 'Review whether every replica is needed (consider a HorizontalPodAutoscaler) and right-size per-pod requests.',

  check(resource, config) {
    const replicas = getReplicas(resource);
    let cpu = 0;
    let mem = 0;
    for (const c of getContainers(resource)) {
      cpu += parseCpu(c.container.resources?.requests?.cpu) ?? 0;
      mem += parseMemory(c.container.resources?.requests?.memory) ?? 0;
    }
    const totalCpu = cpu * replicas;
    const totalMem = mem * replicas;

    if (totalCpu > config.maxTotalCpuCores || totalMem > config.maxTotalMemoryGiB) {
      return [{
        path: ['spec', 'replicas'],
        description: `${replicas} replica(s) reserve ${round(totalCpu)} CPU cores and ${round(totalMem)} GiB memory in total ` +
          `(thresholds: ${config.maxTotalCpuCores} cores / ${config.maxTotalMemoryGiB} GiB).`,
      }];
    }
    return [];
  },
};
