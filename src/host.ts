// Where the app is running: a normal browser tab, or a webview inside the VS Code extension
// (vscode-extension/). In VS Code the extension host reads the workspace's AL and opens files in the editor.

import type { RawFile } from './ext/load';

/** Messages the extension host sends to the webview. */
export type FromHost =
  | { type: 'workspaceFiles'; files: RawFile[] }
  /** Walk through the procedure at this line of a workspace file (the path as sent in workspaceFiles). */
  | { type: 'showProcedure'; path: string; line: number };
/** Messages the webview sends to the extension host. */
export type ToHost = { type: 'ready' } | { type: 'openFile'; path: string; line: number } | { type: 'notice'; text: string };

interface VsCodeApi {
  postMessage(msg: ToHost): void;
}
declare function acquireVsCodeApi(): VsCodeApi;

// acquireVsCodeApi may be called only once per webview.
const api: VsCodeApi | null = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;

export const inVSCode = api !== null;

// Lets the stylesheet take VS Code's theme colours (html.in-vscode in styles.css).
if (inVSCode) document.documentElement.classList.add('in-vscode');

/** In VS Code with a light theme (VS Code puts the theme kind on <body>). */
export const lightTheme = () => inVSCode && /\bvscode-(light|high-contrast-light)\b/.test(document.body.className);

export const postToHost = (msg: ToHost) => api?.postMessage(msg);

/** Listen for the extension host; returns the unsubscribe. Does nothing in a browser. */
export function onHostMessage(fn: (msg: FromHost) => void): () => void {
  if (!api) return () => {};
  const handler = (e: MessageEvent) => {
    const d = e.data as FromHost | undefined;
    if (d && typeof d === 'object' && (d.type === 'workspaceFiles' || d.type === 'showProcedure')) fn(d);
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

/** Open a workspace file in the VS Code editor at a line (1-based). The path is as the host sent it. */
export const openInEditor = (path: string, line: number) => postToHost({ type: 'openFile', path, line });
