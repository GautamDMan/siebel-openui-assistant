// Prefers the folder's own ESLint, otherwise the bundled one. The folder's config applies either way
async function lint(root, file, text) {
  let ESLint;
  try {
    ({ ESLint } = require(require.resolve('eslint', { paths: [root] })));
  } catch {
    ({ ESLint } = require('eslint')); // bundled copy
  }
  try {
    const results = await new ESLint({ cwd: root }).lintText(text, { filePath: require('path').join(root, file) });
    const lines = results.flatMap(r => r.messages).slice(0, 50)
      .map(m => `line ${m.line}: ${m.message} (${m.ruleId || 'parse'})`);
    return lines.length ? `ESLint findings:\n${lines.join('\n')}` : 'ESLint: no findings.';
  } catch (e) {
    return `ESLint not run: ${e.message}`;
  }
}

module.exports = { lint };
