const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { lint } = require('../src/lint');

test('built-in rules work in a folder with no setup', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'siebel-'));
  const code = 'define("x", [], function () { $("a").bind("click", missing); });\n';
  const out = await lint(dir, 'DemoPR.js', code);
  assert.match(out, /built-in rules/);
  assert.match(out, /no-jquery\/no-bind/);
  assert.match(out, /no-undef/);
  fs.rmSync(dir, { recursive: true, force: true });
});
