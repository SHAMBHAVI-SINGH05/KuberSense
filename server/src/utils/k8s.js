// Helpers that hide where things live in different Kubernetes kinds,
// so each rule doesn't have to repeat this logic.

const WORKLOAD_KINDS = ['Deployment', 'StatefulSet', 'Pod'];
const SUPPORTED_KINDS = ['Deployment', 'Pod', 'StatefulSet', 'Service', 'ConfigMap', 'Namespace'];

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// The "pod spec" (containers, volumes, securityContext...) lives in different places:
//   Pod:                   spec
//   Deployment/StatefulSet: spec.template.spec
// Returns { spec, path } or null for kinds without pods (Service, ConfigMap...).
function getPodSpec(resource) {
  const { kind, data } = resource;
  if (kind === 'Pod') {
    return isObject(data.spec) ? { spec: data.spec, path: ['spec'] } : null;
  }
  if (kind === 'Deployment' || kind === 'StatefulSet') {
    const spec = data.spec?.template?.spec;
    return isObject(spec) ? { spec, path: ['spec', 'template', 'spec'] } : null;
  }
  return null;
}

// Every container with its position, e.g.
// { container, index: 0, name: 'web', path: ['spec','template','spec','containers',0] }
function getContainers(resource, { includeInit = false } = {}) {
  const pod = getPodSpec(resource);
  if (!pod) return [];
  const groups = includeInit ? ['initContainers', 'containers'] : ['containers'];
  const result = [];
  for (const group of groups) {
    const list = pod.spec[group];
    if (!Array.isArray(list)) continue;
    list.forEach((container, index) => {
      if (!isObject(container)) return;
      result.push({
        container,
        index,
        name: container.name || `${group}[${index}]`,
        isInit: group === 'initContainers',
        path: [...pod.path, group, index],
      });
    });
  }
  return result;
}

// Kubernetes defaults replicas to 1 when it is not written.
function getReplicas(resource) {
  if (resource.kind === 'Deployment' || resource.kind === 'StatefulSet') {
    const r = resource.data.spec?.replicas;
    return Number.isInteger(r) && r >= 0 ? r : 1;
  }
  return resource.kind === 'Pod' ? 1 : 0;
}

// ['spec','containers',0,'image'] → "spec.containers[0].image"
function pathToString(path) {
  return path.reduce((acc, seg) => (typeof seg === 'number' ? `${acc}[${seg}]` : acc ? `${acc}.${seg}` : seg), '');
}

module.exports = {
  WORKLOAD_KINDS,
  SUPPORTED_KINDS,
  isObject,
  getPodSpec,
  getContainers,
  getReplicas,
  pathToString,
};
