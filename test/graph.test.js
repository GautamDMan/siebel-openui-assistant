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

test('reads manifest links and parses templates', () => {
  const { template } = require('../src/templates');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'siebel-'));
  fs.mkdirSync(path.join(dir, '.siebel'));
  fs.writeFileSync(path.join(dir, 'APM.js'), template('A', 'PM'));
  fs.writeFileSync(path.join(dir, 'BPR.js'), template('B', 'PR'));
  fs.writeFileSync(path.join(dir, '.siebel', 'manifest.csv'), 'My Applet,APM,BPR\n');
  const graph = G.build(dir);
  assert.deepStrictEqual(graph.nodes['APM.js'].names, ['APM']);
  assert.deepStrictEqual(graph.edges, [{ from: 'BPR.js', to: 'APM.js', type: 'manifest' }]);
  fs.rmSync(dir, { recursive: true, force: true });
});
