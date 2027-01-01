const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { template } = require('./templates');

const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function showGraph(g) {
  const files = Object.keys(g.nodes);
  const r = Math.max(200, files.length * 9), size = 2 * r + 400;
  const pos = Object.fromEntries(files.map((f, i) => {
    const a = 2 * Math.PI * i / files.length;
    return [f, [size / 2 + r * Math.cos(a), size / 2 + r * Math.sin(a)]];
  }));
  const lines = g.edges.map(e => `<line x1="${pos[e.from][0]}" y1="${pos[e.from][1]}" x2="${pos[e.to][0]}" y2="${pos[e.to][1]}"><title>${esc(`${e.from} ${e.type} ${e.to}`)}</title></line>`).join('');
  const dots = files.map(f => `<circle cx="${pos[f][0]}" cy="${pos[f][1]}" r="6"/><text x="${pos[f][0] + 9}" y="${pos[f][1] + 4}">${esc(path.basename(f))}</text>`).join('');
  vscode.window.createWebviewPanel('siebelGraph', 'Siebel Code Graph', vscode.ViewColumn.One).webview.html =
    `<style>line{stroke:var(--vscode-descriptionForeground);stroke-width:1.5}circle{fill:#f59e0b}text{fill:var(--vscode-foreground);font-size:12px}</style><svg width="${size}" height="${size}">${lines}${dots}</svg>`;
}

async function newPmPr(root) {
  const name = await vscode.window.showInputBox({
    prompt: 'Name without PM/PR, e.g. AccountList',
    validateInput: v => /^[A-Za-z]\w*$/.test(v) ? null : 'Letters, digits and _ only'
  });
  if (!name) return;
  for (const kind of ['PM', 'PR']) {
    const file = path.join(root, `${name}${kind}.js`);
    fs.writeFileSync(file, template(name, kind), { flag: 'wx' }); // never overwrites
    await vscode.window.showTextDocument(vscode.Uri.file(file), { preview: false });
  }
}

async function applyFix(p) {
  if (!p) throw new Error('Run @siebel /fix first.');
  const uri = vscode.Uri.file(p.file);
  const preview = await vscode.workspace.openTextDocument({ content: p.code, language: 'javascript' });
  await vscode.commands.executeCommand('vscode.diff', uri, preview.uri, 'Proposed fix');
  if (await vscode.window.showInformationMessage('Apply this fix?', 'Apply') !== 'Apply') return;
  const doc = await vscode.workspace.openTextDocument(uri);
  if (doc.getText() !== p.original) throw new Error('File changed since the fix was made. Run /fix again.');
  const edit = new vscode.WorkspaceEdit();
  edit.replace(uri, new vscode.Range(0, 0, doc.lineCount, 0), p.code);
  await vscode.workspace.applyEdit(edit);
}

module.exports = { showGraph, newPmPr, applyFix };
