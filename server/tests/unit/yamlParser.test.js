const { parseYaml } = require('../../src/services/yamlParser');
const { classifyDocuments } = require('../../src/services/validationService');

function expectAppError(fn, status) {
  try {
    fn();
  } catch (err) {
    expect(err.statusCode).toBe(status);
    return err;
  }
  throw new Error('Expected an error');
}

describe('parseYaml', () => {
  it('parses a single document', () => {
    const { documents } = parseYaml('apiVersion: v1\nkind: Namespace\nmetadata:\n  name: team-a\n');
    expect(documents).toHaveLength(1);
    expect(documents[0].data.kind).toBe('Namespace');
    expect(documents[0].startLine).toBe(1);
  });

  it('parses multiple documents separated by ---, skipping empty ones', () => {
    const src = 'kind: Namespace\napiVersion: v1\nmetadata: { name: a }\n---\n---\nkind: ConfigMap\napiVersion: v1\nmetadata: { name: b }\n---\n';
    const { documents } = parseYaml(src);
    expect(documents.map((d) => d.data.kind)).toEqual(['Namespace', 'ConfigMap']);
    expect(documents[1].startLine).toBe(6);
  });

  it.each([
    ['an empty string', ''],
    ['only whitespace', '   \n\n  '],
    ['only comments', '# nothing here\n# still nothing\n'],
  ])('rejects %s with 422', (_, src) => {
    const err = expectAppError(() => parseYaml(src), 422);
    expect(err.message).toMatch(/empty/i);
  });

  it('rejects malformed YAML with line and column', () => {
    const src = 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: "unclosed\nspec: {}\n';
    const err = expectAppError(() => parseYaml(src), 422);
    expect(err.message).toBe('YAML could not be parsed');
    expect(err.details[0].line).toBeGreaterThanOrEqual(4);
    expect(err.details[0].col).toEqual(expect.any(Number));
  });

  it('reports duplicate keys as an error', () => {
    const err = expectAppError(() => parseYaml('kind: Pod\nkind: Service\n'), 422);
    expect(err.details[0].line).toBe(2);
  });

  it('refuses to expand an alias bomb', () => {
    const lines = ['a: &a ["x","x","x","x","x","x","x","x","x","x"]'];
    for (let i = 0; i < 6; i += 1) {
      const prev = String.fromCharCode(97 + i);
      const next = String.fromCharCode(98 + i);
      lines.push(`${next}: &${next} [${Array(10).fill(`*${prev}`).join(',')}]`);
    }
    expectAppError(() => parseYaml(lines.join('\n')), 422);
  });

  it('lineOf finds a path, or the nearest existing parent', () => {
    const src = 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: p\nspec:\n  containers:\n    - name: a\n      image: nginx\n';
    const [doc] = parseYaml(src).documents;
    expect(doc.lineOf(['spec', 'containers', 0, 'image'])).toBe(8);
    expect(doc.lineOf(['spec', 'containers', 0, 'securityContext'])).toBe(7); // missing → container line
    expect(doc.lineOf(['metadata', 'name'])).toBe(4);
  });
});

describe('classifyDocuments', () => {
  it('separates supported, unsupported and invalid documents', () => {
    const src = [
      'apiVersion: v1\nkind: Service\nmetadata: { name: web }',
      'apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata: { name: web }',
      '- just\n- a list',
      'apiVersion: v1\nmetadata: { name: no-kind }',
    ].join('\n---\n');
    const { resources, unsupported, issues } = classifyDocuments(parseYaml(src).documents);
    expect(resources.map((r) => r.kind)).toEqual(['Service']);
    expect(unsupported.map((r) => r.kind)).toEqual(['Ingress']);
    expect(issues).toHaveLength(2);
  });
});
