const fs = require('fs');
const path = require('path');
const { parseYaml } = require('../../src/services/yamlParser');
const { classifyDocuments } = require('../../src/services/validationService');
const { runRules } = require('../../src/rules');

const FIXTURES = path.join(__dirname, '..', 'fixtures');

function readFixture(relPath) {
  return fs.readFileSync(path.join(FIXTURES, relPath), 'utf8');
}

// Parse + classify, returning only the supported resources (what rules receive).
function resourcesFrom(source) {
  const { documents } = parseYaml(source);
  return classifyDocuments(documents).resources;
}

function findingsFrom(source) {
  return runRules(resourcesFrom(source));
}

module.exports = { readFixture, resourcesFrom, findingsFrom };
