const test = require('node:test');
const assert = require('node:assert');
const { build } = require('../src/context');

test('outline mode summarises linked files', () => {
  const node = { names: [], extends: [], methods: ['Save'], props: [], fields: [], invokes: [] };
  const args = {
    graph: { nodes: { 'APR.js': node, 'APM.js': node }, edges: [] }, current: 'APR.js',
    related: ['APM.js'], dependents: [], limit: 10000,
    read: f => f === 'APM.js' ? 'SECRET_BODY'.repeat(100) : 'current source'
  };
  const small = build({ ...args, mode: 'outline' });
  assert.ok(small.complete && !small.out.includes('SECRET_BODY') && small.out.includes('Save'));
  assert.ok(build({ ...args, mode: 'full' }).out.includes('SECRET_BODY'));
});
