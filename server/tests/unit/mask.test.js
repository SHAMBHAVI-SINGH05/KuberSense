const { maskSecrets } = require('../../src/utils/mask');
const { parseYaml } = require('../../src/services/yamlParser');
const { classifyDocuments } = require('../../src/services/validationService');
const { readFixture } = require('../helpers/scan');

function mask(source) {
  const { resources, unsupported } = classifyDocuments(parseYaml(source).documents);
  return maskSecrets(source, [...resources, ...unsupported]);
}

describe('maskSecrets', () => {
  it('replaces secret-looking values and keeps everything else identical', () => {
    const source = readFixture('rules/SEC-006.bad.yaml');
    const { masked, maskedCount } = mask(source);

    expect(maskedCount).toBe(2);
    expect(masked).not.toContain('SuperSecret123!');
    expect(masked).not.toContain('abcd-1234-efgh');
    expect(masked).toContain('value: info'); // non-secret env var untouched
    expect(masked.split('\n').length).toBe(source.split('\n').length); // line numbers unchanged
  });

  it('masks every value inside a Secret, even though Secret is not scanned', () => {
    const source = `apiVersion: v1
kind: Secret
metadata: { name: s }
stringData:
  username: admin
  anything: hunter2
---
apiVersion: v1
kind: Namespace
metadata: { name: ns }`;
    const { masked } = mask(source);
    expect(masked).not.toContain('admin');
    expect(masked).not.toContain('hunter2');
  });

  it('leaves YAML without secrets unchanged', () => {
    const source = readFixture('rules/SEC-006.good.yaml');
    expect(mask(source).masked).toBe(source);
  });
});
