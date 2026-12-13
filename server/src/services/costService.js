const defaultPricing = require('../config/pricing');
const { getContainers, getReplicas, WORKLOAD_KINDS } = require('../utils/k8s');
const { parseCpu, parseMemory, round } = require('../utils/units');

// Monthly cost ESTIMATE from resource REQUESTS (what Kubernetes reserves):
//   per workload: (CPU cores × price per core-hour + memory GiB × price per GiB-hour)
//                 × replicas × hours per month
// It is always labelled as an estimate: real bills depend on node types,
// discounts, bin-packing, storage and network, which YAML can't tell us.
function estimateCost(resources, pricing = defaultPricing) {
  const breakdown = [];
  const missingRequests = [];

  for (const r of resources) {
    if (!WORKLOAD_KINDS.includes(r.kind)) continue;
    const replicas = getReplicas(r);

    let cpuPerPod = 0;
    let memPerPod = 0;
    for (const c of getContainers(r)) {
      const cpu = parseCpu(c.container.resources?.requests?.cpu);
      const mem = parseMemory(c.container.resources?.requests?.memory);
      if (cpu === null || mem === null) missingRequests.push(`${r.kind}/${r.name}:${c.name}`);
      cpuPerPod += cpu ?? 0;
      memPerPod += mem ?? 0;
    }

    const cpuCores = cpuPerPod * replicas;
    const memoryGiB = memPerPod * replicas;
    const monthly = (cpuCores * pricing.cpuPerCoreHour + memoryGiB * pricing.memoryPerGiBHour) * pricing.hoursPerMonth;

    breakdown.push({
      kind: r.kind,
      name: r.name,
      namespace: r.namespace,
      replicas,
      cpuCores: round(cpuCores, 3),
      memoryGiB: round(memoryGiB, 3),
      monthlyCost: round(monthly),
    });
  }

  const sum = (key) => breakdown.reduce((acc, b) => acc + b[key], 0);
  return {
    isEstimate: true,
    currency: pricing.currency,
    totalCpuCores: round(sum('cpuCores'), 3),
    totalMemoryGiB: round(sum('memoryGiB'), 3),
    monthlyCost: round(sum('monthlyCost')),
    breakdown,
    // Containers without valid requests count as 0, so the estimate is a lower bound.
    incomplete: missingRequests.length > 0,
    missingRequests,
    assumptions: {
      cpuPerCoreHour: pricing.cpuPerCoreHour,
      memoryPerGiBHour: pricing.memoryPerGiBHour,
      hoursPerMonth: pricing.hoursPerMonth,
      basis: 'resource requests × replicas',
    },
  };
}

module.exports = { estimateCost };
