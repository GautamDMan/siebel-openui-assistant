# Siebel Open UI PM/PR Assistant

VS Code extension for Siebel Open UI Presentation Models and Physical Renderers, using local Microsoft Foundry Local models.

## Features
- Skills: `/review`, `/explain`, `/impact`, `/create`
- Code graph of the open folder, saved to `.siebel/codegraph.json`
- Model picker for Foundry Local

## Requirements
- VS Code 1.101 or later
- Node.js 20 or later (to build)
- Foundry Local with a downloaded model

## Build
    npm install
    npm run build      # syntax check, tests, .vsix package
    code --install-extension siebel-openui-assistant-0.9.0.vsix

For development, open the folder in VS Code and press F5.

## Usage
1. Start Foundry Local.
2. Run **Siebel: Open PM/PR Folder**, then **Siebel: Select Local Model**.
3. Open a PM or PR and use `@siebel /review` in Chat, or **Siebel: Ask About Current File**.

## More
- `@siebel /fix`, then **Review and apply fix** shows a diff first (only when the whole file fits in context)
- **Siebel: Show Code Graph** and **Siebel: New PM/PR**
- Optional `.siebel/manifest.csv`: `ObjectName,NamePM,NamePR`

## Settings
| Setting | Purpose |
|---|---|
| `siebel.endpoint` | Server URL; empty means auto-detect |
| `siebel.model` | Model ID |
| `siebel.maxContextChars` | Source code sent to the model |

## ESLint
PM and PR files (`*PM.js`, `*PR.js`) are underlined in the editor and listed in Problems. No other extension or install is needed: ESLint, SonarJS, jQuery, RequireJS and Siebel rules are built in. A working ESLint config in your folder takes priority.

Bundled `eslint-plugin-sonarjs` is licensed LGPL-3.0-only.

## Token use
`siebel.contextMode` is `outline` by default: the current file is sent in full and linked files are summarised. Use `full` for deeper cross-file reviews.

## Sidebar and right-click
Click the owl outline in the Activity Bar for a chat panel that needs no Copilot or Chat view. Right-click a PM/PR file in the editor to review, explain or fix it.

## Custom skills
Override `base`, `review`, `explain`, `impact` or `create` with `.siebel/skills/<name>.md` in your PM/PR folder.

## Limitations
The graph is regex-based. Dynamic names and Siebel repository Manifest mappings are not detected.

## License
MIT. See `LICENSE`.
