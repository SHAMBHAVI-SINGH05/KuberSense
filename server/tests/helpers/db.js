const mongoose = require('mongoose');
const os = require('os');

const LOOPBACK_URI = /^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/([^/?#]*))?(?:\?[^#]*)?$/i;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function workerDatabaseName(workerId = process.env.JEST_WORKER_ID || '1') {
  return `kubesense_test_${workerId}`;
}

// Tests must use an explicitly supplied local MongoDB service. In particular,
// mongodb+srv and every non-loopback host (including Atlas) are rejected before
// mongoose is allowed to open a connection.
function validateTestUri(uri) {
  if (typeof uri !== 'string' || !uri.trim()) {
    throw new Error('TEST_MONGODB_URI is required. Start a disposable local MongoDB test service.');
  }

  const match = uri.trim().match(LOOPBACK_URI);
  if (!match) {
    throw new Error('Unsafe TEST_MONGODB_URI. Tests only allow a single local MongoDB host (localhost/127.0.0.1/::1); Atlas and remote hosts are forbidden.');
  }

  const requestedDatabase = match[2];
  if (requestedDatabase && !/(?:^|[_-])(?:test|ci)(?:$|[_-])/i.test(requestedDatabase)) {
    throw new Error(`Unsafe MongoDB database name "${requestedDatabase}" in TEST_MONGODB_URI. Use a test/CI database name.`);
  }

  return uri.trim();
}

function assertSafeConnection() {
  const host = String(mongoose.connection.host || '').replace(/^\[|\]$/g, '').toLowerCase();
  const expectedName = workerDatabaseName();
  if (mongoose.connection.readyState !== 1 || !LOOPBACK_HOSTS.has(host) || mongoose.connection.name !== expectedName) {
    throw new Error('Refusing database cleanup: active MongoDB connection is not the expected local test database.');
  }
}

async function connect() {
  // No fallback to MONGODB_URI: production configuration is never a test input.
  const uri = validateTestUri(process.env.TEST_MONGODB_URI);
  const dbName = workerDatabaseName();
  // directConnection prevents a local server from redirecting the driver to
  // replica-set members outside loopback.
  await mongoose.connect(uri, {
    dbName,
    directConnection: true,
    runtimeAdapters: { os },
    serverSelectionTimeoutMS: 5000,
  });
  try {
    assertSafeConnection();
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
}

async function clear() {
  if (mongoose.connection.readyState !== 1) return;
  assertSafeConnection();
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

async function close() {
  try {
    if (mongoose.connection.readyState === 1) {
      assertSafeConnection();
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
}

module.exports = { connect, clear, close, validateTestUri, workerDatabaseName };
