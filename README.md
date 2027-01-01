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
    code --install-extension siebel-openui-assistant-0.5.0.vsix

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
The latest ESLint is bundled. Put your `eslint.config.js` in the PM/PR folder. If that folder has its own ESLint, it is used instead. Install any plugins or packages your config imports in that folder. `.eslintrc*` files need ESLint 8 installed there (`npm install -D eslint@8`).

## Custom skills
Override `base`, `review`, `explain`, `impact` or `create` with `.siebel/skills/<name>.md` in your PM/PR folder.

## Limitations
The graph is regex-based. Dynamic names and Siebel repository Manifest mappings are not detected.

## License
MIT. See `LICENSE`.
