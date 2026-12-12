const mongoose = require('mongoose');

// Tests talk to a SEPARATE database on the Atlas cluster, never the real one.
// Jest may run test files in parallel worker processes, so each worker gets
// its own database: kubesense_test_1, kubesense_test_2, ...
const dbName = `kubesense_test_${process.env.JEST_WORKER_ID || '1'}`;

async function connect() {
  const uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    throw new Error('No database URL for tests. Set MONGODB_URI (or MONGODB_URI_TEST) in server/.env.');
  }
  // dbName overrides whatever database name is written in the URL.
  await mongoose.connect(uri, { dbName });

  // Safety net: clear() deletes data, so refuse to run against anything
  // that is not clearly a test database.
  if (!mongoose.connection.name.includes('_test_')) {
    await mongoose.disconnect();
    throw new Error(`Refusing to run tests against database "${mongoose.connection.name}"`);
  }
}

// Empty every collection so each test starts from a clean database.
async function clear() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function close() {
  try {
    await mongoose.connection.dropDatabase(); // leave nothing behind on Atlas
  } catch {
    // Not fatal: the database user may not have permission to drop databases.
  }
  await mongoose.disconnect();
}

module.exports = { connect, clear, close };
