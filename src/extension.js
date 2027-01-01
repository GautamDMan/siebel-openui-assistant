const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const G = require('./graph');
const M = require('./model');
const { lint } = require('./lint');
const ui = require('./features');
const diagnostics = require('./diagnostics');

let graph, root, proposal;
const cfg = () => vscode.workspace.getConfiguration('siebel');

function getGraph() {
  const next = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!next) throw new Error('Open your PM/PR folder first.');
  if (!graph || next !== root) {
    root = next;
    graph = G.build(root);
    fs.mkdirSync(path.join(root, '.siebel'), { recursive: true });
    fs.writeFileSync(path.join(root, '.siebel', 'codegraph.json'), JSON.stringify(graph, null, 1));
  }
  return graph;
}

// Includes unsaved editor changes
function source(file) {
  const full = path.join(root, file);
  const doc = vscode.workspace.textDocuments.find(d => d.uri.fsPath === full);
  return doc ? doc.getText() : fs.readFileSync(full, 'utf8');
}

function skill(ctx, name) {
  const local = path.join(root, '.siebel', 'skills', `${name}.md`);
  return fs.readFileSync(fs.existsSync(local) ? local : ctx.asAbsolutePath(`skills/${name}.md`), 'utf8');
}

function context(question) {
  const active = vscode.window.activeTextEditor?.document.uri.fsPath;
  let current = active && path.relative(root, active).replace(/\\/g, '/');
  if (!graph.nodes[current])
    current = Object.keys(graph.nodes).find(f =>
      question.toLowerCase().includes(path.basename(f, '.js').toLowerCase()));
  let left = cfg().get('maxContextChars');
  if (!current) return { out: Object.keys(graph.nodes).join('\n').slice(0, left), used: [] };
  let out = `Current file: ${current}\nUsed by: ${G.dependents(graph, current).join(', ') || 'none found'}\n` +
    graph.edges.filter(e => e.from === current || e.to === current)
      .map(e => `${e.from} -${e.type}-> ${e.to}`).join('\n');
  const used = [];
  let complete = false;
  for (const f of [current, ...G.related(graph, current)]) {
    if (left <= 0) break;
    const code = source(f);
    const part = code.slice(0, left);
    left -= part.length;
    if (f === current) complete = part.length === code.length;
    out += `\n--- ${f}${part.length < code.length ? ' (TRUNCATED)' : ''} ---\n${part}\n`;
    used.push(f);
  }
  return { out, used, current, complete };
}

async function getBase() {
  const base = await M.endpoint(cfg().get('endpoint'));
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)) {
    const ok = await vscode.window.showWarningMessage(
      `${base} is not this machine. Send source code there?`, { modal: true }, 'Send');
    if (ok !== 'Send') throw new Error('Cancelled.');
  }
  return base;
}

async function pickModel() {
  const models = await M.listModels(await getBase());
  const model = await vscode.window.showQuickPick(models, { placeHolder: 'Local model' });
  if (model) await cfg().update('model', model, vscode.ConfigurationTarget.Global);
  return model;
}

async function answer(ctx, name, question, write, token, history = []) {
  getGraph();
  const base = await getBase();
  const model = cfg().get('model') || await pickModel();
  if (!model) return;
  let { out, used, current, complete } = context(question);
  if (current && vscode.workspace.isTrusted) {
    const findings = await lint(root, current, source(current));
    out = `${findings}\n\n${out}`;
    write(`_${findings.split('\n')[0]}_\n\n`);
  }
  write(`_${model} · context: ${used.join(', ') || 'file list only'}_\n\n`);
  const abort = new AbortController();
  token?.onCancellationRequested(() => abort.abort());
  let reply = '';
  await M.chat(base, model, [
    { role: 'system', content: skill(ctx, 'base') + (name ? '\n' + skill(ctx, name) : '') },
    ...history,
    { role: 'user', content: `${out}\n\nQuestion: ${question || name}` }
  ], t => { reply += t; write(t); }, abort.signal);
  const blocks = [...reply.matchAll(/```[\w]*\n([\s\S]*?)```/g)];
  if (name !== 'fix' || !complete || blocks.length !== 1) return false;
  proposal = { file: path.join(root, current), code: blocks[0][1], original: source(current) };
  return true;
}

// Earlier turns of this chat, shortened to suit small local context windows
const past = turns => turns.slice(-6).map(t => t.prompt !== undefined
  ? { role: 'user', content: t.prompt.slice(0, 2000) }
  : { role: 'assistant', content: t.response.map(p => p.value?.value || '').join('').slice(0, 2000) });

function activate(ctx) {
  diagnostics.activate(ctx);
  const channel = vscode.window.createOutputChannel('Siebel Assistant');
  const watcher = vscode.workspace.createFileSystemWatcher('**/{*.js,manifest.csv}');
  const reset = () => { graph = undefined; };
  ctx.subscriptions.push(channel, watcher,
    watcher.onDidChange(reset), watcher.onDidCreate(reset), watcher.onDidDelete(reset),
    vscode.workspace.onDidSaveTextDocument(reset));
  const cmd = (id, fn) => ctx.subscriptions.push(vscode.commands.registerCommand(id, async () => {
    try { await fn(); } catch (e) { vscode.window.showErrorMessage(e.message); }
  }));
  cmd('siebel.openFolder', async () => {
    const pick = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false });
    if (pick) await vscode.commands.executeCommand('vscode.openFolder', pick[0]);
  });
  cmd('siebel.buildGraph', () => {
    reset();
    const g = getGraph();
    vscode.window.showInformationMessage(`Code graph: ${Object.keys(g.nodes).length} files, ${g.edges.length} links`);
  });
  cmd('siebel.showGraph', () => ui.showGraph(getGraph()));
  cmd('siebel.newPmPr', () => { getGraph(); return ui.newPmPr(root); });
  cmd('siebel.applyFix', () => ui.applyFix(proposal));
  cmd('siebel.selectModel', pickModel);
  cmd('siebel.ask', async () => {
    const q = await vscode.window.showInputBox({ prompt: 'Ask about the current PM/PR' });
    if (!q) return;
    channel.show(true);
    channel.appendLine(`\n> ${q}`);
    await answer(ctx, '', q, t => channel.append(t));
  });
  if (!vscode.chat?.createChatParticipant) return;
  const participant = vscode.chat.createChatParticipant('siebel.assistant',
    async (req, chat, stream, token) => {
      try {
        if (await answer(ctx, req.command, req.prompt, t => stream.markdown(t), token, past(chat.history)))
          stream.button({ command: 'siebel.applyFix', title: 'Review and apply fix' });
      } catch (e) { stream.markdown(`Error: ${e.message}`); }
    });
  participant.iconPath = vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icon.png');
  ctx.subscriptions.push(participant);
}

module.exports = { activate };
