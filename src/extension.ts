
import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';

const SNAPSHOT_FOLDER_NAME = 'snapshot';
// Language ID -> file extension
const LANGUAGE_EXTENSIONS: Record<string, string> = {
  plaintext: 'txt',
  javascript: 'js',
  javascriptreact: 'jsx',
  typescript: 'ts',
  typescriptreact: 'tsx',
  python: 'py',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  csharp: 'cs',
  go: 'go',
  rust: 'rs',
  php: 'php',
  ruby: 'rb',
  swift: 'swift',
  kotlin: 'kt',
  dart: 'dart',
  html: 'html',
  css: 'css',
  scss: 'scss',
  less: 'less',
  json: 'json',
  jsonc: 'jsonc',
  yaml: 'yaml',
  toml: 'toml',
  xml: 'xml',
  markdown: 'md',
  shellscript: 'sh',
  powershell: 'ps1',
  sql: 'sql',
  dockerfile: 'dockerfile',
  makefile: 'mk',
  bat: 'bat',
  lua: 'lua',
  perl: 'pl',
  r: 'r',
  vue: 'vue',
  svelte: 'svelte',
  graphql: 'graphql',
  diff: 'diff'
};

function getFileExtension(languageId: string): string {
  return LANGUAGE_EXTENSIONS[languageId]
    ?? (languageId && /^[a-zA-Z0-9_-]+$/.test(languageId)
      ? languageId
      : 'txt');
}

function getTimestamp(): string {
  const now = new Date();

  const pad = (n: number) => String(n).padStart(2, '0');

  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate())
  ].join('-') + '_' + [
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds())
  ].join('-') + `-${String(now.getMilliseconds()).padStart(3, '0')}`;
}

async function saveAllUntitledFiles(): Promise<void> {
  const documents = vscode.workspace.textDocuments.filter(
    document => document.isUntitled
  );

  if (documents.length === 0) {
    vscode.window.showInformationMessage(
      'No untitled documents to snapshot.'
    );
    return;
  }

  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];

  if (!workspaceFolder) {
    vscode.window.showErrorMessage(
      'Please open a workspace folder first.'
    );
    return;
  }

  const timestamp = getTimestamp();

  const snapshotDir = path.join(
    workspaceFolder.uri.fsPath,
    SNAPSHOT_FOLDER_NAME,
    timestamp
  );

  try {
    await fs.mkdir(snapshotDir, { recursive: true });

    let savedCount = 0;

    for (const document of documents) {
      // Extract Untitled-x from the untitled document URI
      const originalName = path.basename(
        document.uri.path
      ) || 'Untitled';

      const extension = getFileExtension(
        document.languageId
      );

      const filename = `${originalName}.${extension}`;

      const destination = path.join(
        snapshotDir,
        filename
      );

      await fs.writeFile(
        destination,
        document.getText(),
        'utf8'
      );

      savedCount++;
    }

    vscode.window.showInformationMessage(
      `Snapshot created: ${savedCount} file(s) saved to ${path.relative(
        workspaceFolder.uri.fsPath,
        snapshotDir
      )}`
    );

  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : String(error);

    vscode.window.showErrorMessage(
      `Snapshot failed: ${message}`
    );
  }
}

export function activate(context: vscode.ExtensionContext) {
  const command = vscode.commands.registerCommand(
    'untitledOneTab.saveAll',
    saveAllUntitledFiles
  );

  context.subscriptions.push(command);
}

export function deactivate() { }
