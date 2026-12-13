const { validateTestUri, workerDatabaseName } = require('../helpers/db');

describe('test database safety', () => {
  it('accepts loopback MongoDB URIs for test and CI databases', () => {
    expect(validateTestUri('mongodb://127.0.0.1:27017/kubesense_ci'))
      .toBe('mongodb://127.0.0.1:27017/kubesense_ci');
    expect(validateTestUri('mongodb://localhost:27017/kubesense_test'))
      .toBe('mongodb://localhost:27017/kubesense_test');
    expect(validateTestUri('mongodb://[::1]:27017/?directConnection=true'))
      .toBe('mongodb://[::1]:27017/?directConnection=true');
  });

  it.each([
    'mongodb+srv://user:password@cluster.example.mongodb.net/kubesense_test',
    'mongodb://cluster.example.mongodb.net:27017/kubesense_test',
    'mongodb://127.0.0.1:27017/kubesense',
    'mongodb://localhost:27017/kubesense,cluster.example.mongodb.net/test',
    '',
    undefined,
  ])('rejects unsafe or missing test URI: %s', (uri) => {
    expect(() => validateTestUri(uri)).toThrow();
  });

  it('uses a dedicated worker-specific test database name', () => {
    expect(workerDatabaseName('4')).toBe('kubesense_test_4');
  });
});
