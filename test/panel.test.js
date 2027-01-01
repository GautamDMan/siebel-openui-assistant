const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

test('panel page script parses', () => {
  const load = Module._load;
  Module._load = (name, ...rest) => name === 'vscode' ? {} : load(name, ...rest);
  const page = require('../src/panel').html();
  Module._load = load;
  assert.doesNotThrow(() => new Function(page.match(/<script[^>]*>([\s\S]*)<\/script>/)[1]));
});
