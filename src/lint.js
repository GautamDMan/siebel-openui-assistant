const path = require('path');

async function run(ESLint, options, root, file, text) {
  const results = await new ESLint({ cwd: root, ...options })
    .lintText(text, { filePath: path.join(root, file) });
  return results.flatMap(r => r.messages).slice(0, 50)
    .map(m => `line ${m.line}: ${m.message} (${m.ruleId || 'parse'})`);
}

const report = (source, lines) =>
  `ESLint (${source}): ${lines.length || 'no'} findings\n${lines.join('\n')}`;

// The folder's own config wins; the bundled rules need no setup by the user
async function lint(root, file, text) {
  let reason = '';
  try {
    let ESLint;
    try {
      ({ ESLint } = require(require.resolve('eslint', { paths: [root] })));
    } catch {
      ({ ESLint } = require('eslint'));
    }
    return report('folder config', await run(ESLint, {}, root, file, text));
  } catch (e) {
    if (!/Could not find (a )?config/i.test(e.message))
      reason = `; folder config failed: ${e.message.split('\n')[0]}`;
  }
  try {
    const { ESLint } = require('eslint');
    const options = { overrideConfigFile: path.join(__dirname, 'eslint-default.config.js') };
    return report(`built-in rules${reason}`, await run(ESLint, options, root, file, text));
  } catch (e) {
    return `ESLint not run: ${e.message}`;
  }
}

module.exports = { lint };
