const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const G = require('./graph');
const M = require('./model');
const { lint } = require('./lint');

let graph, root;
const cfg = () => vscode.workspace.getConfiguration('siebel');

function rebuild() {
  root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return;
  graph = G.build(root);
  fs.mkdirSync(path.join(root, '.siebel'), { recursive: true });
  fs.writeFileSync(path.join(root, '.siebel', 'codegraph.json'), JSON.stringify(graph, null, 1));
}

function skill(ctx, name) {
  const local = path.join(root, '.siebel', 'skills', `${name}.md`);
  const file = fs.existsSync(local) ? local : ctx.asAbsolutePath(`skills/${name}.md`);
  return fs.readFileSync(file, 'utf8');
}

function context(question) {
  const active = vscode.window.activeTextEditor?.document.uri.fsPath;
  let current = active && path.relative(root, active).replace(/\\/g, '/');
  if (!graph.nodes[current])
    current = Object.keys(graph.nodes).find(f =>
      question.toLowerCase().includes(path.basename(f, '.js').toLowerCase()));
  let left = cfg().get('maxContextChars');
  let out = `Files in project: ${Object.keys(graph.nodes).length}\n`;
  if (!current) return { out: out + Object.keys(graph.nodes).join('\n').slice(0, left), used: [] };
  out += `Current file: ${current}\nUsed by (direct and indirect): ${G.dependents(graph, current).join(', ') || 'none found'}\n`;
  out += `Graph edges:\n${graph.edges.filter(e => e.from === current || e.to === current)
    .map(e => `${e.from} -${e.type}-> ${e.to}`).join('\n')}\n`;
  const used = [];
  for (const f of [current, ...G.related(graph, current)]) {
    if (left <= 0) break;
    const code = fs.readFileSync(path.join(root, f), 'utf8');
    const part = code.slice(0, left);
    left -= part.length;
    out += `\n--- ${f}${part.length < code.length ? ' (TRUNCATED)' : ''} ---\n${part}\n`;
    used.push(f);
  }
  return { out, used, current };
}

async function pickModel() {
  const base = await M.endpoint(cfg().get('endpoint'));
  const model = await vscode.window.showQuickPick(await M.listModels(base), { placeHolder: 'Local model' });
  if (model) await cfg().update('model', model, vscode.ConfigurationTarget.Global);
  return model;
}

async function answer(ctx, name, question, write, token) {
  rebuild();
  if (!root) return write('Open your PM/PR folder first.');
  const base = await M.endpoint(cfg().get('endpoint'));
  const model = cfg().get('model') || await pickModel();
  if (!model) return;
  let { out, used, current } = context(question);
  // loading ESLint executes code from the folder, so require a trusted workspace
  if (current && vscode.workspace.isTrusted) {
    const findings = await lint(root, current);
    out = `${findings}\n\n${out}`;
    write(`_${findings.split('\n')[0]}_\n\n`);
  }
  write(`_${model} · context: ${used.join(', ') || 'file list only'}_\n\n`);
  const abort = new AbortController();
  token?.onCancellationRequested(() => abort.abort());
  await M.chat(base, model, [
    { role: 'system', content: skill(ctx, 'base') + (name ? '\n' + skill(ctx, name) : '') },
    { role: 'user', content: `${out}\n\nQuestion: ${question || name}` }
  ], write, abort.signal);
}

function activate(ctx) {
  const channel = vscode.window.createOutputChannel('Siebel Assistant');
  const cmd = (id, fn) => ctx.subscriptions.push(vscode.commands.registerCommand(id, async () => {
    try { await fn(); } catch (e) { vscode.window.showErrorMessage(e.message); }
  }));
  cmd('siebel.openFolder', async () => {
    const pick = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false });
    if (pick) await vscode.commands.executeCommand('vscode.openFolder', pick[0]);
  });
  cmd('siebel.buildGraph', () => {
    rebuild();
    vscode.window.showInformationMessage(graph
      ? `Code graph: ${Object.keys(graph.nodes).length} files, ${graph.edges.length} links`
      : 'Open a folder first.');
  });
  cmd('siebel.selectModel', pickModel);
  cmd('siebel.ask', async () => {
    const q = await vscode.window.showInputBox({ prompt: 'Ask about the current PM/PR' });
    if (!q) return;
    channel.show(true);
    channel.appendLine(`\n> ${q}`);
    await answer(ctx, '', q, t => channel.append(t));
  });
  ctx.subscriptions.push(channel);
  if (vscode.chat?.createChatParticipant)
  {
    const participant = vscode.chat.createChatParticipant('siebel.assistant',
      async (req, _c, stream, token) => {
        try { await answer(ctx, req.command, req.prompt, t => stream.markdown(t), token); }
        catch (e) { stream.markdown(`Error: ${e.message}`); }
      });
    participant.iconPath = vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icon.png');
    ctx.subscriptions.push(participant);
  }
}

module.exports = { activate };
