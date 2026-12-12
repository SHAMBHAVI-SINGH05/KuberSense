const { estimateCost } = require('../../src/services/costService');
const { resourcesFrom } = require('../helpers/scan');

const pricing = { currency: 'USD', cpuPerCoreHour: 0.04, memoryPerGiBHour: 0.005, hoursPerMonth: 730 };

const deployment = `apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
spec:
  replicas: 3
  template:
    spec:
      containers:
        - name: web
          image: nginx:1.25.3
          resources:
            requests: { cpu: 500m, memory: 512Mi }
        - name: sidecar
          image: envoy:1.30.0
          resources:
            requests: { cpu: 250m, memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata: { name: web }
spec: { ports: [{ port: 80 }] }`;

describe('estimateCost', () => {
  it('multiplies requests by replicas and prices', () => {
    const cost = estimateCost(resourcesFrom(deployment), pricing);
    // per pod: 0.75 cores, 0.75 GiB → × 3 replicas = 2.25 cores, 2.25 GiB
    expect(cost.totalCpuCores).toBe(2.25);
    expect(cost.totalMemoryGiB).toBe(2.25);
    // (2.25 × 0.04 + 2.25 × 0.005) × 730 = 73.9125
    expect(cost.monthlyCost).toBe(73.91);
    expect(cost.isEstimate).toBe(true);
    expect(cost.incomplete).toBe(false);
    expect(cost.breakdown).toHaveLength(1); // the Service has no cost
  });

  it('marks the estimate incomplete when requests are missing', () => {
    const yaml = `apiVersion: v1
kind: Pod
metadata: { name: p }
spec:
  containers: [{ name: a, image: "nginx:1.25.3" }]`;
    const cost = estimateCost(resourcesFrom(yaml), pricing);
    expect(cost.monthlyCost).toBe(0);
    expect(cost.incomplete).toBe(true);
    expect(cost.missingRequests).toEqual(['Pod/p:a']);
  });
});
