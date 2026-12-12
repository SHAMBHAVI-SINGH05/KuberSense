const { getContainers, WORKLOAD_KINDS } = require('../../utils/k8s');

// "nginx" → tag null; "nginx:1.25" → "1.25"; "registry:5000/app" → null (5000 is a port);
// "app@sha256:..." → pinned by digest.
function parseImage(image) {
  if (image.includes('@')) return { digest: true, tag: null };
  const lastSlash = image.lastIndexOf('/');
  const lastColon = image.lastIndexOf(':');
  return { digest: false, tag: lastColon > lastSlash ? image.slice(lastColon + 1) : null };
}

module.exports = {
  id: 'REL-004',
  category: 'Reliability',
  severity: 'Medium',
  title: 'Unpinned container image tag',
  appliesTo: WORKLOAD_KINDS,
  impact: 'A "latest" or missing tag can pull a different image on each restart, causing surprise breakages and making rollbacks unreliable.',
  recommendation: 'Use a specific version tag (e.g. nginx:1.25.3) or an image digest (image@sha256:...).',

  check(resource) {
    const hits = [];
    for (const c of getContainers(resource, { includeInit: true })) {
      const { image } = c.container;
      if (typeof image !== 'string' || image.trim() === '') {
        hits.push({
          path: c.path,
          container: c.name,
          severity: 'High',
          title: 'Missing container image',
          description: `Container "${c.name}" has no image, so the pod cannot start.`,
          recommendation: 'Set the image field to a specific, versioned image.',
        });
        continue;
      }
      const { digest, tag } = parseImage(image.trim());
      if (digest) continue;
      if (tag === null) {
        hits.push({ path: [...c.path, 'image'], container: c.name, description: `Image "${image}" has no tag, so Kubernetes uses "latest".` });
      } else if (tag === 'latest') {
        hits.push({ path: [...c.path, 'image'], container: c.name, description: `Image "${image}" uses the "latest" tag.` });
      }
    }
    return hits;
  },
};

module.exports.parseImage = parseImage;
