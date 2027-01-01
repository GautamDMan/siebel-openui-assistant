const vscode = require('vscode');

function register(ctx, answer) {
  let view, abort, fix = false, log = [];
  const post = () => view?.webview.postMessage({ log, fix, busy: !!abort });

  async function ask(command, text) {
    if (abort) return;
    const history = log.slice(-6).map(m => ({ role: m.role, content: m.text.slice(0, 2000) }));
    const reply = { role: 'assistant', text: '' };
    log.push({ role: 'user', text: `${command ? `/${command} ` : ''}${text}` }, reply);
    abort = new vscode.CancellationTokenSource();
    fix = false;
    post();
    try {
      fix = await answer(ctx, command, text, t => { reply.text += t; post(); }, abort.token, history);
    } catch (e) {
      reply.text += abort.token.isCancellationRequested ? '\n(stopped)' : `\nError: ${e.message}`;
    }
    abort.dispose();
    abort = undefined;
    post();
  }

  ctx.subscriptions.push(vscode.window.registerWebviewViewProvider('siebel.chat', {
    resolveWebviewView(v) {
      view = v;
      v.webview.options = { enableScripts: true };
      v.webview.html = html();
      v.onDidDispose(() => { view = undefined; });
      v.webview.onDidReceiveMessage(m => {
        if (m.type === 'ask') ask(m.command, m.text);
        else if (m.type === 'stop') abort?.cancel();
        else if (m.type === 'apply') vscode.commands.executeCommand('siebel.applyFix');
        else if (m.type === 'clear' && !abort) { log = []; fix = false; post(); }
        else post();
      });
    }
  }));

  // right-click commands on PM/PR files
  for (const command of ['review', 'explain', 'fix'])
    ctx.subscriptions.push(vscode.commands.registerCommand(`siebel.${command}File`, async uri => {
      if (uri) await vscode.window.showTextDocument(uri);
      await vscode.commands.executeCommand('siebel.chat.focus');
      await ask(command, '');
    }));
}

// Model output is only ever inserted with textContent, never as HTML
function html() {
  const nonce = require('crypto').randomBytes(16).toString('hex');
  return `<!DOCTYPE html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
<style nonce="${nonce}">
body{display:flex;flex-direction:column;height:100vh;margin:0;padding:0 8px;box-sizing:border-box;font-family:var(--vscode-font-family)}
#log{flex:1;overflow:auto}
pre{white-space:pre-wrap;word-break:break-word;font-family:inherit}
.user{color:#ff6a00;font-weight:600}
textarea{background:var(--vscode-input-background);color:var(--vscode-input-foreground);border:1px solid var(--vscode-input-border,transparent)}
button{background:var(--vscode-button-background);color:var(--vscode-button-foreground);border:0;padding:4px 8px;margin:4px 4px 4px 0;cursor:pointer}
button:disabled{opacity:.4}
</style>
<div id="log"></div>
<div><button id="apply" hidden>Review and apply fix</button></div>
<textarea id="q" rows="3" placeholder="Ask about the open PM/PR (Enter to send)"></textarea>
<div><button data-c="">Send</button><button data-c="review">Review</button><button data-c="explain">Explain</button><button data-c="impact">Impact</button><button data-c="fix">Fix</button><button data-c="create">Create</button><button id="stop">Stop</button><button id="clear">Clear</button></div>
<script nonce="${nonce}">
const api = acquireVsCodeApi(), $ = id => document.getElementById(id);
const send = c => {
  const text = $('q').value.trim();
  if (!c && !text) return;
  api.postMessage({ type: 'ask', command: c, text });
  $('q').value = '';
};
document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => send(b.dataset.c));
for (const id of ['stop', 'clear', 'apply']) $(id).onclick = () => api.postMessage({ type: id });
$('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(''); } };
onmessage = ({ data }) => {
  $('log').replaceChildren(...data.log.map(m => {
    const p = document.createElement('pre');
    p.className = m.role;
    p.textContent = m.text || '…';
    return p;
  }));
  $('log').scrollTop = $('log').scrollHeight;
  document.querySelectorAll('[data-c]').forEach(b => b.disabled = data.busy);
  $('stop').disabled = !data.busy;
  $('apply').hidden = !data.fix;
};
api.postMessage({ type: 'ready' });
</script>`;
}

module.exports = { register, html };
