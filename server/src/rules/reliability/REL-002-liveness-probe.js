const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');

module.exports = {
  id: 'REL-002',
  category: 'Reliability',
  severity: 'Medium',
  title: 'Missing liveness probe',
  appliesTo: WORKLOAD_KINDS,
  impact: 'If the app hangs (deadlock, stuck event loop), Kubernetes will not restart it.',
  recommendation:
    'Add a livenessProbe (httpGet, tcpSocket or exec) that checks the app is still responsive. ' +
    'Use your app\'s real health endpoint/port — replace placeholders like <HEALTH_PATH> and <PORT>.',

  check(resource) {
    return getContainers(resource)
      .filter((c) => !c.container.livenessProbe)
      .map((c) => ({
        path: c.path,
        container: c.name,
        description: `Container "${c.name}" has no livenessProbe.`,
      }));
  },
};
