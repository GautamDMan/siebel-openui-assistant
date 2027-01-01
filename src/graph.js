const fs = require('fs');
const path = require('path');

const all = (s, re) => [...new Set([...s.matchAll(re)].map(m => m[1]))];

function parse(code) {
  const src = code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  const names = all(src, /SiebelAppFacade\.(\w+)\s*=\s*\(?\s*function/g)
    .concat(all(src, /Namespace\(\s*["']SiebelAppFacade\.(\w+)/g));
  const deps = [...src.matchAll(/define\s*\([^\[]*\[([^\]]*)\]/g)]
    .flatMap(m => all(m[1], /["']([^"']+)["']/g));
  return {
    names: [...new Set(names)],
    extends: all(src, /Extend\(\s*\w+\s*,\s*SiebelAppFacade\.(\w+)/g),
    refs: all(src, /SiebelAppFacade\.(\w+)/g),
    deps,
    props: all(src, /AddProperty\(\s*["']([^"']+)/g),
    methods: all(src, /\.prototype\.(\w+)\s*=/g),
    fields: all(src, /(?:Get|Set)FieldValue\(\s*["']([^"']+)/g),
    invokes: all(src, /["']InvokeMethod["']\s*,\s*["']([^"']+)/g)
  };
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js') && !e.name.endsWith('.min.js')) out.push(p);
  }
  return out;
}

const stem = f => path.basename(f, '.js').toLowerCase();

function build(root) {
  const nodes = {};
  for (const f of walk(root))
    nodes[path.relative(root, f).replace(/\\/g, '/')] = parse(fs.readFileSync(f, 'utf8'));
  const owner = {};
  for (const [f, n] of Object.entries(nodes)) n.names.forEach(x => (owner[x] = f));
  const edges = [];
  const linked = new Set();
  const add = (from, to, type) => {
    const key = `${from}|${to}`;
    if (!to || to === from || linked.has(key)) return;
    linked.add(key);
    edges.push({ from, to, type });
  };
  const files = Object.keys(nodes);
  for (const f of files) {
    const n = nodes[f];
    n.extends.forEach(x => add(f, owner[x], 'extends'));
    n.refs.forEach(x => add(f, owner[x], 'references'));
    n.deps.forEach(d => add(f, files.find(g => stem(g) === stem(d)), 'depends'));
    if (/pr$/.test(stem(f)))
      add(f, files.find(g => stem(g) === stem(f).replace(/pr$/, 'pm')), 'pairs');
  }
  // Optional .siebel/manifest.csv rows: ObjectName,FileOrClass,FileOrClass...
  const csv = path.join(root, '.siebel', 'manifest.csv');
  if (fs.existsSync(csv))
    for (const row of fs.readFileSync(csv, 'utf8').split(/\r?\n/)) {
      const found = row.split(',').slice(1)
        .map(c => files.find(g => stem(g) === stem(c.trim()))).filter(Boolean);
      const pm = found.find(g => stem(g).endsWith('pm'));
      found.forEach(g => add(g, pm, 'manifest'));
    }
  return { nodes, edges };
}

// Every file that directly or indirectly uses `file`
function dependents(g, file) {
  const seen = new Set([file]);
  for (const cur of seen)
    g.edges.filter(e => e.to === cur).forEach(e => seen.add(e.from));
  seen.delete(file);
  return [...seen];
}

function related(g, file) {
  return [...new Set(g.edges.flatMap(e =>
    e.from === file ? [e.to] : e.to === file ? [e.from] : []))];
}

module.exports = { build, dependents, related };
