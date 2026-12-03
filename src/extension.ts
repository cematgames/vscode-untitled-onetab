
import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';

const SNAPSHOT_FOLDER_NAME = 'snapshot';

// Keep saved documents open after saving.
const CLOSE_FILES_AFTER_SAVE = false;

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
  console.log(
    '[Untitled OneTab] Open documents:',
    vscode.workspace.textDocuments.map(document => ({
      uri: document.uri.toString(),
      scheme: document.uri.scheme,
      languageId: document.languageId,
      isUntitled: document.isUntitled
    }))
  );

  const documents = vscode.workspace.textDocuments.filter(
    document => document.uri.scheme === 'untitled'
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
    const errors: string[] = [];

    // Process documents sequentially.
    for (const document of documents) {
      try {
        // Preserve the original content before closing the editor.
        const content = document.getText();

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

        const destinationUri = vscode.Uri.file(destination);

        // Remember the original editor group.
        const editor = await vscode.window.showTextDocument(
          document,
          { preview: false }
        );

        const viewColumn = editor.viewColumn;

        // 1. Write the actual file to the predetermined path.
        await fs.writeFile(destination, content, 'utf8');

        // 2. Verify that the file exists.
        await fs.stat(destination);

        // 3. Close the original untitled editor.
        await vscode.commands.executeCommand(
          'workbench.action.revertAndCloseActiveEditor'
        );

        // 4. Reopen the saved file only when configured to keep tabs open.
        if (!CLOSE_FILES_AFTER_SAVE) {
          const savedDocument = await vscode.workspace.openTextDocument(
            destinationUri
          );

          await vscode.window.showTextDocument(
            savedDocument,
            {
              viewColumn,
              preview: false
            }
          );

          // 5. Verify the resulting editor.
          if (
            savedDocument.uri.scheme !== 'file' ||
            savedDocument.isDirty ||
            savedDocument.uri.fsPath !== destination
          ) {
            throw new Error(
              `Saved editor verification failed: ${filename}`
            );
          }
        }

        savedCount++;

      } catch (error) {
        const message = error instanceof Error
          ? error.message
          : String(error);

        errors.push(message);
      }
    }

    const relativePath = path.relative(
      workspaceFolder.uri.fsPath,
      snapshotDir
    );

    if (errors.length > 0) {
      vscode.window.showWarningMessage(
        `Saved ${savedCount}/${documents.length} files. ` +
        `${errors.length} failed. Snapshot: ${relativePath}`
      );

      console.error(
        '[Untitled OneTab] Save errors:',
        errors
      );
    } else {
      vscode.window.showInformationMessage(
        `Successfully saved ${savedCount} file(s). ` +
        `Snapshot: ${relativePath}`
      );
    }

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
