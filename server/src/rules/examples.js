// Short bad/good YAML for each rule, shown in the Rules Library.
// `scope` says where the text belongs, so tests can put it into a full file and
// prove that the bad example really triggers the rule and the good one doesn't:
//   workload  → under a Deployment's spec
//   pod       → under the pod's spec
//   container → inside one container
module.exports = {
  'REL-001': { scope: 'workload', bad: 'replicas: 1', good: 'replicas: 3' },
  'REL-002': {
    scope: 'container',
    bad: '# no livenessProbe',
    good: 'livenessProbe:\n  httpGet:\n    path: /healthz   # your app\'s real path\n    port: 8080',
  },
  'REL-003': {
    scope: 'container',
    bad: '# no readinessProbe',
    good: 'readinessProbe:\n  httpGet:\n    path: /ready     # your app\'s real path\n    port: 8080',
  },
  'REL-004': { scope: 'container', bad: 'image: nginx:latest', good: 'image: nginx:1.27.3' },
  'REL-005': {
    scope: 'container',
    bad: 'resources: {}',
    good: 'resources:\n  limits:\n    cpu: 500m\n    memory: 512Mi',
  },
  'SEC-001': {
    scope: 'container',
    bad: 'securityContext:\n  runAsUser: 0',
    good: 'securityContext:\n  runAsNonRoot: true\n  runAsUser: 10001',
  },
  'SEC-002': {
    scope: 'container',
    bad: 'securityContext:\n  privileged: true',
    good: 'securityContext:\n  privileged: false',
  },
  'SEC-003': {
    scope: 'container',
    bad: 'securityContext:\n  allowPrivilegeEscalation: true',
    good: 'securityContext:\n  allowPrivilegeEscalation: false',
  },
  'SEC-004': { scope: 'pod', bad: 'hostNetwork: true', good: 'hostNetwork: false' },
  'SEC-005': {
    scope: 'pod',
    bad: 'volumes:\n  - name: docker\n    hostPath:\n      path: /var/run/docker.sock',
    good: 'volumes:\n  - name: cache\n    emptyDir: {}',
  },
  'SEC-006': {
    scope: 'container',
    bad: 'env:\n  - name: DB_PASSWORD\n    value: changeme123',
    good: 'env:\n  - name: DB_PASSWORD\n    valueFrom:\n      secretKeyRef:\n        name: db-secrets\n        key: password',
  },
  'COST-001': {
    scope: 'container',
    bad: 'resources: {}',
    good: 'resources:\n  requests:\n    cpu: 250m\n    memory: 256Mi',
  },
  'COST-002': {
    scope: 'container',
    bad: 'resources:\n  requests:\n    cpu: "8"\n    memory: 1Gi',
    good: 'resources:\n  requests:\n    cpu: 500m\n    memory: 1Gi',
  },
  'COST-003': {
    scope: 'container',
    bad: 'resources:\n  requests:\n    cpu: 500m\n    memory: 32Gi',
    good: 'resources:\n  requests:\n    cpu: 500m\n    memory: 1Gi',
  },
  'COST-004': {
    scope: 'container',
    replicas: 10,
    bad: '# with replicas: 10\nresources:\n  requests:\n    cpu: "3"\n    memory: 2Gi',
    good: '# with replicas: 10\nresources:\n  requests:\n    cpu: 250m\n    memory: 512Mi',
  },
};
