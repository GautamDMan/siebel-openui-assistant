const path = require('path');

async function run(ESLint, options, root, file, text) {
  const results = await new ESLint({ cwd: root, ...options })
    .lintText(text, { filePath: path.join(root, file) });
  return results.flatMap(r => r.messages);
}

// The folder's own config wins (trusted folders only); the bundled rules need no setup
async function analyse(root, file, text, trusted = true) {
  let reason = '';
  if (trusted) {
    try {
      let ESLint;
      try {
        ({ ESLint } = require(require.resolve('eslint', { paths: [root] })));
      } catch {
        ({ ESLint } = require('eslint'));
      }
      return { source: 'folder config', messages: await run(ESLint, {}, root, file, text) };
    } catch (e) {
      if (!/Could not find (a )?config/i.test(e.message))
        reason = `; folder config failed: ${e.message.split('\n')[0]}`;
    }
  }
  const { ESLint } = require('eslint');
  const options = { overrideConfigFile: path.join(__dirname, 'eslint-default.config.js') };
  return { source: `built-in rules${reason}`, messages: await run(ESLint, options, root, file, text) };
}

async function lint(root, file, text) {
  try {
    const { source, messages } = await analyse(root, file, text);
    const lines = messages.slice(0, 50).map(m => `line ${m.line}: ${m.message} (${m.ruleId || 'parse'})`);
    return `ESLint (${source}): ${messages.length || 'no'} findings\n${lines.join('\n')}`;
  } catch (e) {
    return `ESLint not run: ${e.message}`;
  }
}

module.exports = { lint, analyse };
