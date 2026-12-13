const { analyzeYaml } = require('../../src/services/scanService');
const { parseYaml } = require('../../src/services/yamlParser');
const { maskText } = require('../../src/utils/mask');

// A small Pod with the given env lines and args. "LEAK" marks every secret value.
const pod = ({ env = '        - { name: MODE, value: ok }', args = '[]', labels = '' } = {}) => `apiVersion: v1
kind: Pod
metadata:
  name: a
${labels}spec:
  containers:
    - name: c
      image: app:1.0
      env:
${env}
      args: ${args}
`;

const cases = {
  'a password inside a URL': pod({ env: '        - name: DATABASE_URL\n          value: postgres://app:LEAK@db/prod' }),
  'a URL password containing @': pod({ env: '        - name: DATABASE_URL\n          value: postgres://app:LEAK@LEAK@db/prod' }),
  'an option with =': pod({ args: '["--password=LEAK"]' }),
  'an option followed by its value': pod({ args: '["--api-key", "LEAK"]' }),
  'an alias': pod({ labels: '  labels:\n    x: &pw LEAK\n', env: '        - name: DB_PASSWORD\n          value: *pw' }),
  'a multi-line value': pod({ env: '        - name: DB_PASSWORD\n          value: |\n            LEAK\n            LEAK\n        - { name: MODE, value: ok }' }),
  'a document without kind': `${pod()}---\nstringData:\n  anything: LEAK\n`,
  'a kind that is not scanned': `${pod()}---\nkind: CronJob\nspec:\n  containers:\n    - env:\n        - { name: API_KEY, value: LEAK }\n`,
  'a Secret inside a List': `${pod()}---\nkind: List\nitems:\n  - kind: Secret\n    data: { anything: LEAK }\n`,
  'a properties file in a ConfigMap': `${pod()}---\napiVersion: v1\nkind: ConfigMap\nmetadata: { name: cm }\ndata:\n  app.properties: |\n    mode=fast\n    db.password = LEAK\n`,
};

describe('secrets never reach the saved YAML', () => {
  it.each(Object.entries(cases))('%s', (_, source) => {
    const result = analyzeYaml(source);
    expect(JSON.stringify(result)).not.toContain('LEAK');
    expect(result.maskedSecretCount).toBeGreaterThan(0);
    expect(() => parseYaml(result.yaml)).not.toThrow(); // still valid YAML
    expect(result.yaml.split('\n').length).toBe(source.split('\n').length); // same line numbers
  });

  it('leaves references and ordinary settings alone', () => {
    const source = `${pod({
      env: [
        '        - { name: SECRET_NAME, value: my-secret }',
        '        - { name: TOKEN_TTL, value: 5m }',
        '        - { name: AUTH_ENABLED, value: "true" }',
        '        - { name: AUTHOR, value: jane }',
        '        - { name: DB_PASSWORD, value: $(FROM_ELSEWHERE) }',
        '        - { name: SITE, value: "http://example.com:8080/a" }',
      ].join('\n'),
      args: '["--token-ttl=5m", "--verbose"]',
    })}  volumes:\n    - name: tls\n      secret: { secretName: tls-cert }\n`;
    const result = analyzeYaml(source);
    expect(result.yaml).toBe(source);
    expect(result.findings.filter((f) => f.ruleId === 'SEC-006')).toHaveLength(0);
  });

  it('SEC-006 reports URL passwords and command options', () => {
    const ids = (source) => analyzeYaml(source).findings.filter((f) => f.ruleId === 'SEC-006');
    expect(ids(cases['a password inside a URL'])[0].description).toMatch(/DATABASE_URL/);
    expect(ids(cases['an option followed by its value'])[0].description).toMatch(/--api-key/);
  });

  it('maskText hides secrets in free text', () => {
    expect(maskText('why is postgres://u:LEAK@h bad?')).toBe('why is postgres://u:********@h bad?');
    expect(maskText('password: LEAK')).toBe('password: ********');
  });
});
