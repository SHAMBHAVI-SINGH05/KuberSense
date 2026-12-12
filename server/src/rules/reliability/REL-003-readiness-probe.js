const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');

module.exports = {
  id: 'REL-003',
  category: 'Reliability',
  severity: 'Medium',
  title: 'Missing readiness probe',
  appliesTo: WORKLOAD_KINDS,
  impact: 'Traffic may be sent to the pod before it is ready (e.g. while starting up), causing errors.',
  recommendation:
    'Add a readinessProbe so the pod only receives traffic once it can serve requests. ' +
    'Use your app\'s real readiness endpoint/port — replace placeholders like <READY_PATH> and <PORT>.',

  check(resource) {
    return getContainers(resource)
      .filter((c) => !c.container.readinessProbe)
      .map((c) => ({
        path: c.path,
        container: c.name,
        description: `Container "${c.name}" has no readinessProbe.`,
      }));
  },
};
