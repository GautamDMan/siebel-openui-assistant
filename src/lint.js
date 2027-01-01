// Uses the ESLint and config installed in the PM/PR folder, so team rules apply unchanged
async function lint(root, file) {
  let ESLint;
  try {
    ({ ESLint } = require(require.resolve('eslint', { paths: [root] })));
  } catch {
    return 'ESLint not run: it is not installed in this folder.';
  }
  try {
    const results = await new ESLint({ cwd: root }).lintFiles([file]);
    const lines = results.flatMap(r => r.messages).slice(0, 50)
      .map(m => `line ${m.line}: ${m.message} (${m.ruleId || 'parse'})`);
    return lines.length ? `ESLint findings:\n${lines.join('\n')}` : 'ESLint: no findings.';
  } catch (e) {
    return `ESLint not run: ${e.message}`;
  }
}

module.exports = { lint };
