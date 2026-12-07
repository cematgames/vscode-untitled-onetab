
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

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

let outputChannel: vscode.OutputChannel | undefined;

function getOutputChannel(): vscode.OutputChannel {
  if (!outputChannel) {
    outputChannel = vscode.window.createOutputChannel('Untitled OneTab');
  }

  return outputChannel;
}

async function getUniqueFilename(
  snapshotDir: string,
  originalName: string,
  extension: string,
  usedNames: Set<string>
): Promise<string> {
  const safeName = originalName.replace(
    /[<>:"/\\|?*\x00-\x1F]/g,
    '_'
  );

  let filename = `${safeName}.${extension}`;
  let counter = 1;

  while (usedNames.has(filename)) {
    filename = `${safeName}-${++counter}.${extension}`;
  }

  // Also avoid overwriting an existing file.
  while (true) {
    try {
      await fs.access(path.join(snapshotDir, filename));

      filename = `${safeName}-${++counter}.${extension}`;
    } catch {
      break;
    }
  }

  usedNames.add(filename);

  return filename;
}

async function verifyWrittenFile(
  destination: string,
  expectedContent: string
): Promise<void> {
  const stats = await fs.stat(destination);

  if (!stats.isFile()) {
    throw new Error(
      'The destination exists but is not a regular file.'
    );
  }

  const writtenContent = await fs.readFile(destination, 'utf8');

  if (writtenContent !== expectedContent) {
    throw new Error(
      'The written file contents do not match the original document.'
    );
  }
}

function findTabs(documentUri: vscode.Uri): vscode.Tab[] {
  return vscode.window.tabGroups.all
    .flatMap(group => group.tabs)
    .filter(tab =>
      tab.input instanceof vscode.TabInputText &&
      tab.input.uri.toString() === documentUri.toString()
    );
}

async function closeUntitledTabs(
  document: vscode.TextDocument
): Promise<void> {
  // tabGroups.close() shows a "Save changes?" prompt for dirty
  // untitled tabs, so revert-and-close each tab instead.
  // That command acts on the active editor, so every tab is
  // activated first and checked before it is closed.
  const maxAttempts = findTabs(document.uri).length;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const tab = findTabs(document.uri)[0];

    if (!tab) {
      return;
    }

    await vscode.window.showTextDocument(document, {
      viewColumn: tab.group.viewColumn,
      preview: false
    });

    const activeUri = vscode.window.activeTextEditor?.document.uri;

    if (activeUri?.toString() !== document.uri.toString()) {
      throw new Error(
        'Could not activate the untitled tab, so it was not closed.'
      );
    }

    await vscode.commands.executeCommand(
      'workbench.action.revertAndCloseActiveEditor'
    );
  }

  if (findTabs(document.uri).length > 0) {
    throw new Error(
      'Some tabs of the untitled document could not be closed.'
    );
  }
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

  // Use the first workspace folder.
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
  } catch (error) {
    vscode.window.showErrorMessage(
      `UntitledTab: Cannot create snapshot directory: ${getErrorMessage(error)}`
    );
    return;
  }

  let savedCount = 0;
  const usedNames = new Set<string>();

  // Process documents sequentially. Stop at the first failure.
  for (const document of documents) {
    // Capture the content before anything is closed.
    const content = document.getText();

    const originalName = path.basename(
      document.uri.path
    ) || 'Untitled';

    const extension = getFileExtension(
      document.languageId
    );

    let destination = path.join(
      snapshotDir,
      `${originalName}.${extension}`
    );

    try {
      const filename = await getUniqueFilename(
        snapshotDir,
        originalName,
        extension,
        usedNames
      );

      destination = path.join(snapshotDir, filename);

      const destinationUri = vscode.Uri.file(destination);

      // Remember the editor group the document is shown in.
      const editor = await vscode.window.showTextDocument(
        document,
        { preview: false }
      );

      const viewColumn = editor.viewColumn;

      // 1. Write the file. 'wx' fails instead of overwriting.
      await fs.writeFile(destination, content, {
        encoding: 'utf8',
        flag: 'wx'
      });

      // 2. Verify the file exists and its content matches.
      //    The untitled tab is only closed after this passes.
      await verifyWrittenFile(destination, content);

      // Make sure the editor was not changed since the content
      // was captured, so closing it cannot lose any edits.
      if (document.getText() !== content) {
        throw new Error(
          'Document changed during snapshot. The untitled tab was left open.'
        );
      }

      // 3. Close the original untitled tab(s).
      await closeUntitledTabs(document);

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
          savedDocument.uri.fsPath !== destinationUri.fsPath
        ) {
          throw new Error(
            `Saved editor verification failed: ${filename}`
          );
        }
      }

      savedCount++;

    } catch (error) {
      const errorMessage = getErrorMessage(error);

      const notProcessed = documents.length - savedCount - 1;

      const details = [
        `Failed file: ${originalName}`,
        `Destination: ${destination}`,
        `Error: ${errorMessage}`,
        '',
        `Successfully saved: ${savedCount}`,
        'Failed: 1',
        `Not processed: ${notProcessed}`
      ].join('\n');

      console.error('[Untitled OneTab] Save error:', details);

      vscode.window.showErrorMessage(
        `UntitledTab: Snapshot stopped at ${originalName}. ${errorMessage}`,
        'Show Details'
      ).then(selection => {
        if (selection === 'Show Details') {
          const output = getOutputChannel();

          output.appendLine(details);
          output.show(true);
        }
      });

      // Stop immediately after the first failure.
      return;
    }
  }

  const relativePath = path.relative(
    workspaceFolder.uri.fsPath,
    snapshotDir
  );

  vscode.window.showInformationMessage(
    `UntitledTab: Successfully saved ${savedCount} file(s). ` +
    `Snapshot: ${relativePath}`
  );
}

export function activate(context: vscode.ExtensionContext) {
  const command = vscode.commands.registerCommand(
    'untitledOneTab.saveAll',
    saveAllUntitledFiles
  );

  context.subscriptions.push(command);
}

export function deactivate() { }
