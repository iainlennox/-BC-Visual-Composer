// Where the app is running: a normal browser tab, or a webview inside the VS Code extension
// (vscode-extension/). In VS Code the extension host reads the workspace's AL and opens files in the editor.

import type { RawFile } from './ext/load';

/** Messages the extension host sends to the webview. */
export type FromHost = { type: 'workspaceFiles'; files: RawFile[] };
/** Messages the webview sends to the extension host. */
export type ToHost = { type: 'ready' } | { type: 'openFile'; path: string; line: number };

interface VsCodeApi {
  postMessage(msg: ToHost): void;
}
declare function acquireVsCodeApi(): VsCodeApi;

// acquireVsCodeApi may be called only once per webview.
const api: VsCodeApi | null = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;

export const inVSCode = api !== null;

export const postToHost = (msg: ToHost) => api?.postMessage(msg);

/** Listen for the extension host; returns the unsubscribe. Does nothing in a browser. */
export function onHostMessage(fn: (msg: FromHost) => void): () => void {
  if (!api) return () => {};
  const handler = (e: MessageEvent) => {
    const d = e.data as FromHost | undefined;
    if (d && typeof d === 'object' && d.type === 'workspaceFiles') fn(d);
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

/** Open a workspace file in the VS Code editor at a line (1-based). The path is as the host sent it. */
export const openInEditor = (path: string, line: number) => postToHost({ type: 'openFile', path, line });
