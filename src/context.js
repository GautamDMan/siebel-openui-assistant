const path = require('path');

const list = (label, items) => items && items.length ? `\n  ${label}: ${items.join(', ')}` : '';

const outline = (file, n) => `${file}` + list('extends', n.extends) + list('methods', n.methods) +
  list('PM properties', n.props) + list('fields', n.fields) + list('invokes', n.invokes);

// Lines in `code` that mention the names, properties or methods of the target file
function usage(code, n) {
  const words = [...n.names, ...n.methods, ...n.props]
    .filter(w => !['Init', 'Setup', 'ShowUI', 'BindData', 'BindEvents', 'EndLife'].includes(w));
  if (!words.length) return '';
  const re = new RegExp(`\\b(${words.join('|')})\\b`);
  return code.split('\n').map((l, i) => re.test(l) ? `  ${i + 1}: ${l.trim()}` : '')
    .filter(Boolean).slice(0, 20).join('\n');
}

// mode "outline": current file in full, linked files summarised. mode "full": all source.
function build({ graph, current, related, dependents, read, command, mode, limit }) {
  let out = `Current file: ${current}\nUsed by: ${dependents.join(', ') || 'none found'}\n` +
    graph.edges.filter(e => e.from === current || e.to === current)
      .map(e => `${e.from} -${e.type}-> ${e.to}`).join('\n');
  let left = limit, complete = false;
  const used = [];
  const add = (title, text) => {
    if (left <= 0 || !text) return false;
    const part = text.slice(0, left);
    left -= part.length;
    out += `\n--- ${title}${part.length < text.length ? ' (TRUNCATED)' : ''} ---\n${part}\n`;
    return part.length === text.length;
  };
  const full = mode === 'full' || command === 'create';
  const impact = command === 'impact' && !full;
  if (impact) add(`${current} (outline)`, outline(current, graph.nodes[current]));
  else complete = add(current, read(current));
  used.push(current);
  for (const f of impact ? dependents : related) {
    if (left <= 0) break;
    const name = path.basename(f);
    if (full) add(f, read(f));
    else if (impact) add(`${f} (lines using ${path.basename(current)})`, usage(read(f), graph.nodes[current]) || `${name}: no direct mention`);
    else add(`${f} (outline only, source not shown)`, outline(f, graph.nodes[f]));
    used.push(f);
  }
  return { out, used, current, complete };
}

module.exports = { build };
