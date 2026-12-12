# BC Visual Composer for VS Code

The BC Visual Composer web app in a VS Code panel, reading the AL extension in your open workspace.

- **BC Visual Composer: Open** (Command Palette) opens the panel beside your code.
- Every `.al` file and `app.json` in the workspace is read (not `.alpackages`) and shown as under
  *Your extensions*. It updates when you save.
- **View source** on one of your objects opens the file in the editor at that line. Microsoft's source still
  opens in the built-in viewer, from GitHub.
- **Walk Through from Here** (right-click in an `.al` file, or the Command Palette) steps through what the
  procedure under the cursor does: its calls into your other codeunits (including `Codeunit.Run`) and table
  procedures, in order, and the tables they touch. It saves the file first.
- The panel follows your VS Code colour theme (light, dark or high contrast) and uses a compact layout: the
  process list and an object's details slide over the diagram rather than taking columns from it.
- Nothing is sent anywhere: the files go from VS Code to the panel only.

## Develop

```sh
cd vscode-extension
npm install
npm run build        # builds the web app into media/ (npm run build:vscode in the root), then the extension
```

Open `vscode-extension/` in VS Code and press **F5** (*Run BC Visual Composer*). In the window that opens,
open an AL project folder (e.g. `examples/credit-hold`) and run **BC Visual Composer: Open**.

`npm run package` makes a `.vsix` (needs `@vscode/vsce`).

## How it fits together

- `src/extension.ts` (extension host): creates the webview, loads `media/index.html` with a `<base>` and a
  Content Security Policy, scans and watches the workspace, and opens files when asked.
- `../src/host.ts` (web app): detects the webview, receives `workspaceFiles`, and sends `ready` / `openFile`.
  In a normal browser it does nothing, so the website is unchanged.

Settings such as panel sizes are kept in the webview's local storage, which VS Code may not keep between
sessions.
