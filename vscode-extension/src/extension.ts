// BC Visual Composer inside VS Code: the web app (built into media/ by `npm run build:webview`) runs in a
// webview panel. This side reads the workspace's AL and app.json files, sends them to the webview, sends
// them again when they are saved, and opens files in the editor when the webview asks.

import * as vscode from 'vscode';

/** One file as the webview's loader expects it (src/ext/load.ts RawFile). */
interface RawFile {
  path: string;
  text: string;
}

type FromWebview = { type: 'ready' } | { type: 'openFile'; path: string; line: number } | { type: 'notice'; text: string };

const SOURCE_GLOB = '**/{*.al,app.json}';
// Compiled dependencies and tool output: not the user's source.
const EXCLUDE_GLOB = '**/{.alpackages,.snapshots,.git,node_modules,.vscode,.output}/**';
// The same limits the web app puts on a picked folder.
const MAX_FILES = 5000;
const MAX_BYTES = 40 * 1024 * 1024;

let current: ComposerPanel | undefined;

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('bcVisualComposer.open', () => panel(context).reveal()),
    // From the editor: step through what the procedure under the cursor does.
    vscode.commands.registerCommand('bcVisualComposer.walkFromHere', async (uri?: vscode.Uri) => {
      const editor = vscode.window.activeTextEditor;
      const target = uri ?? editor?.document.uri;
      if (!target || !/\.al$/i.test(target.path)) {
        vscode.window.showInformationMessage('Open an AL file and put the cursor in a procedure or trigger first.');
        return;
      }
      const path = workspacePath(target);
      if (!path) {
        vscode.window.showInformationMessage('BC Visual Composer reads the open workspace: this file is outside it.');
        return;
      }
      if (editor?.document.isDirty && editor.document.uri.toString() === target.toString()) await editor.document.save();
      // The cursor's line, if the command came from this file's editor; else the top of the file.
      const line = editor && editor.document.uri.toString() === target.toString() ? editor.selection.active.line + 1 : 1;
      await panel(context, true).showProcedure(path, line);
    }),
  );
}

function panel(context: vscode.ExtensionContext, keepFocus = false): ComposerPanel {
  current ??= new ComposerPanel(context.extensionUri, () => (current = undefined), keepFocus);
  return current;
}

/** A file's path as sent to the webview: its workspace folder's name, then its path in that folder. */
function workspacePath(uri: vscode.Uri): string | undefined {
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (!folder) return undefined;
  return `${folder.name}/${vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/')}`;
}

export function deactivate() {
  current?.dispose();
}

class ComposerPanel {
  private readonly panel: vscode.WebviewPanel;
  private readonly media: vscode.Uri;
  private readonly disposables: vscode.Disposable[] = [];
  /** Path as sent to the webview → the file, so the webview can ask to open it. */
  private files = new Map<string, vscode.Uri>();
  private pending: NodeJS.Timeout | undefined;
  /** Set once the page has asked for the files: before then, messages would be lost. */
  private ready = false;
  private queued: { path: string; line: number } | null = null;

  constructor(extensionUri: vscode.Uri, private readonly onDispose: () => void, keepFocus = false) {
    this.media = vscode.Uri.joinPath(extensionUri, 'media');
    this.panel = vscode.window.createWebviewPanel('bcVisualComposer', 'BC Visual Composer', { viewColumn: vscode.ViewColumn.Beside, preserveFocus: keepFocus }, {
      enableScripts: true,
      // The diagram, step and selection live in the page: keep it when the tab is hidden.
      retainContextWhenHidden: true,
      localResourceRoots: [this.media],
    });
    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage((m: FromWebview) => this.onMessage(m), null, this.disposables);

    // Send the source again when it is saved, created or deleted, or when folders are added or removed.
    const watcher = vscode.workspace.createFileSystemWatcher(SOURCE_GLOB);
    const changed = () => this.scheduleSend();
    watcher.onDidChange(changed, null, this.disposables);
    watcher.onDidCreate(changed, null, this.disposables);
    watcher.onDidDelete(changed, null, this.disposables);
    this.disposables.push(watcher, vscode.workspace.onDidChangeWorkspaceFolders(changed));

    this.render().catch((e) => vscode.window.showErrorMessage(`BC Visual Composer could not start: ${e instanceof Error ? e.message : e}`));
  }

  reveal() {
    this.panel.reveal();
  }

  /** Open the walkthrough of the procedure at a line of a workspace file (path as sent to the page). */
  async showProcedure(path: string, line: number) {
    this.panel.reveal(undefined, true);
    if (!this.ready) {
      this.queued = { path, line };
      return;
    }
    // A file created since the last scan: send the workspace again first.
    if (!this.files.has(path)) await this.send();
    await this.panel.webview.postMessage({ type: 'showProcedure', path, line });
  }

  dispose() {
    clearTimeout(this.pending);
    this.onDispose();
    while (this.disposables.length) this.disposables.pop()?.dispose();
    this.panel.dispose();
  }

  /** The built web app, with a base pointing at media/ (its asset and data paths are relative) and a CSP. */
  private async render() {
    const webview = this.panel.webview;
    let html: string;
    try {
      html = new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.media, 'index.html')));
    } catch {
      throw new Error('media/index.html is missing. Run `npm run build` in vscode-extension first.');
    }
    const src = webview.cspSource;
    const csp = [
      "default-src 'none'",
      `script-src ${src}`,
      // React and the diagram set inline styles.
      `style-src ${src} 'unsafe-inline'`,
      `img-src ${src} https: data: blob:`,
      `font-src ${src} data:`,
      // Microsoft's AL source and public extension repositories are read from GitHub, as on the website.
      `connect-src ${src} https://raw.githubusercontent.com https://api.github.com`,
      'worker-src blob:',
    ].join('; ');
    const base = `${webview.asWebviewUri(this.media).toString().replace(/\/?$/, '/')}`;
    const head = `<meta http-equiv="Content-Security-Policy" content="${csp}">\n    <base href="${base}">`;
    webview.html = html.replace(/<head>/i, `<head>\n    ${head}`);
  }

  private async onMessage(m: FromWebview) {
    if (m.type === 'ready') {
      this.ready = true;
      await this.send();
      const q = this.queued;
      this.queued = null;
      if (q) await this.panel.webview.postMessage({ type: 'showProcedure', ...q });
    } else if (m.type === 'openFile') await this.open(m.path, m.line);
    else if (m.type === 'notice') vscode.window.showInformationMessage(`BC Visual Composer: ${m.text}`);
  }

  private scheduleSend() {
    clearTimeout(this.pending);
    // A save-all or a branch switch changes many files at once: send once they settle.
    this.pending = setTimeout(() => this.send().catch(() => {}), 400);
  }

  private async send() {
    const { files, truncated } = await readWorkspace();
    this.files = new Map(files.map((f) => [f.path, f.uri]));
    if (truncated) {
      vscode.window.showWarningMessage(
        'BC Visual Composer read only part of this workspace: it has too much AL. Open the extension folder itself rather than a parent folder.',
      );
    }
    await this.panel.webview.postMessage({ type: 'workspaceFiles', files: files.map(({ path, text }) => ({ path, text })) });
  }

  /** Open a workspace file at a line, in an editor beside the diagram. */
  private async open(path: string, line: number) {
    const uri = this.files.get(path);
    if (!uri) {
      vscode.window.showWarningMessage(`BC Visual Composer: ${path} is no longer in the workspace.`);
      return;
    }
    const doc = await vscode.workspace.openTextDocument(uri);
    const at = new vscode.Position(Math.max(0, Math.min(line - 1, doc.lineCount - 1)), 0);
    // Reuse a column that already shows code, rather than opening a new one each time.
    const other = vscode.window.visibleTextEditors.find((e) => e.viewColumn !== undefined && e.viewColumn !== this.panel.viewColumn);
    await vscode.window.showTextDocument(doc, {
      viewColumn: other?.viewColumn ?? vscode.ViewColumn.Beside,
      selection: new vscode.Range(at, at),
      preview: true,
      preserveFocus: false,
    });
  }
}

/**
 * Every .al file and app.json in the open folders. Paths start with the workspace folder's name, so the
 * extensions are named after their folders and multi-root workspaces don't collide.
 */
async function readWorkspace(): Promise<{ files: (RawFile & { uri: vscode.Uri })[]; truncated: boolean }> {
  const decoder = new TextDecoder('utf-8');
  const out: (RawFile & { uri: vscode.Uri })[] = [];
  let bytes = 0;
  let truncated = false;
  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    const uris = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, SOURCE_GLOB), EXCLUDE_GLOB, MAX_FILES + 1);
    uris.sort((a, b) => a.path.localeCompare(b.path));
    for (const uri of uris) {
      if (out.length >= MAX_FILES) {
        truncated = true;
        break;
      }
      const data = await vscode.workspace.fs.readFile(uri);
      bytes += data.byteLength;
      if (bytes > MAX_BYTES) {
        truncated = true;
        break;
      }
      out.push({ path: workspacePath(uri) ?? uri.path, text: decoder.decode(data).replace(/^﻿/, ''), uri });
    }
  }
  return { files: out, truncated };
}
