const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const G = require('../src/graph');

test('links a PR to its PM', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'siebel-'));
  fs.writeFileSync(path.join(dir, 'DemoPM.js'), 'SiebelAppFacade.DemoPM = (function () {})();');
  fs.writeFileSync(path.join(dir, 'DemoPR.js'), 'SiebelAppFacade.DemoPR = (function () {})();');
  const graph = G.build(dir);
  assert.deepStrictEqual(G.dependents(graph, 'DemoPM.js'), ['DemoPR.js']);
  fs.rmSync(dir, { recursive: true, force: true });
});
