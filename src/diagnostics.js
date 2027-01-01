const vscode = require('vscode');
const path = require('path');
const { analyse } = require('./lint');

const isPmPr = doc => doc.uri.scheme === 'file' && /(PM|PR)\.js$/i.test(doc.fileName);

function activate(ctx) {
  const problems = vscode.languages.createDiagnosticCollection('siebel');
  const log = vscode.window.createOutputChannel('Siebel ESLint');
  const timers = new Map();

  async function check(doc) {
    const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
    if (!folder || !isPmPr(doc)) return;
    const version = doc.version;
    try {
      const root = folder.uri.fsPath;
      const { source, messages } = await analyse(root, path.relative(root, doc.fileName),
        doc.getText(), vscode.workspace.isTrusted);
      if (doc.isClosed || doc.version !== version) return; // stale result
      log.appendLine(`${path.basename(doc.fileName)}: ${messages.length} findings (${source})`);
      problems.set(doc.uri, messages.map(m => {
        const line = Math.max((m.line || 1) - 1, 0), col = Math.max((m.column || 1) - 1, 0);
        const d = new vscode.Diagnostic(
          new vscode.Range(line, col, (m.endLine || m.line || 1) - 1, m.endColumn ? m.endColumn - 1 : col + 1),
          m.message, m.severity === 2 ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning);
        d.source = 'siebel';
        d.code = m.ruleId || 'parse';
        return d;
      }));
    } catch (e) {
      log.appendLine(`ESLint failed: ${e.message}`);
    }
  }

  // wait for a pause in typing
  const later = doc => {
    clearTimeout(timers.get(doc));
    timers.set(doc, setTimeout(() => { timers.delete(doc); check(doc); }, 600));
  };

  ctx.subscriptions.push(problems, log,
    vscode.workspace.onDidOpenTextDocument(check),
    vscode.workspace.onDidSaveTextDocument(check),
    vscode.workspace.onDidChangeTextDocument(e => later(e.document)),
    vscode.workspace.onDidCloseTextDocument(doc => problems.delete(doc.uri)),
    vscode.workspace.onDidGrantWorkspaceTrust(() => vscode.workspace.textDocuments.forEach(check)));
  vscode.workspace.textDocuments.forEach(check);
}

module.exports = { activate };
