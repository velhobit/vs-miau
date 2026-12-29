"use strict";

const vscode = require("vscode");
const crypto = require("node:crypto");

const VIEW_ID = "vs-miau.room";
const OPEN_PANEL_COMMAND = "vs-miau.openPanel";

function buildWebviewHtml(webview, extensionUri) {
  const baseUri = webview.asWebviewUri(extensionUri);
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "style.css"));
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "app.js"));
  const nonce = crypto.randomBytes(16).toString("base64");

  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}'`
  ].join("; ");

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <base href="${baseUri}/">
  <link rel="stylesheet" href="${styleUri}">
  <title>VS Miau</title>
</head>
<body class="vscode-webview">
  <div class="scene-stage">
    <span class="ground-shadow" aria-hidden="true"></span>
    <canvas class="pet-canvas" id="pet-canvas" width="720" height="405"
      tabindex="0" aria-label="Sala interativa do Maiu">
      Seu navegador precisa oferecer suporte ao canvas para mostrar a sala.
    </canvas>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

class VsMiauViewProvider {
  constructor(extensionUri) {
    this.extensionUri = extensionUri;
  }

  resolveWebviewView(webviewView) {
    const { webview } = webviewView;
    webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri]
    };
    webview.html = buildWebviewHtml(webview, this.extensionUri);
  }
}

function activate(context) {
  const provider = new VsMiauViewProvider(context.extensionUri);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(VIEW_ID, provider, {
      webviewOptions: { retainContextWhenHidden: true }
    }),
    vscode.commands.registerCommand(OPEN_PANEL_COMMAND, () => {
      const panel = vscode.window.createWebviewPanel(
        VIEW_ID,
        "VS Miau",
        vscode.ViewColumn.Beside,
        {
          enableScripts: true,
          retainContextWhenHidden: true,
          localResourceRoots: [context.extensionUri]
        }
      );
      panel.webview.html = buildWebviewHtml(panel.webview, context.extensionUri);
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
