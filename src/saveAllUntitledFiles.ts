import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import { getFileExtension } from './languageExtensions';
import { getErrorMessage, getOutputChannel } from './reporting';
import {
  getTimestamp,
  getUniqueFilename,
  verifyWrittenFile
} from './snapshotFiles';
import { closeUntitledTabs } from './editorTabs';
import { getSettings, resolveSnapshotRoot } from './config';

export async function saveAllUntitledFiles(): Promise<void> {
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

  const settings = getSettings(workspaceFolder.uri);

  let snapshotRoot: string;

  try {
    snapshotRoot = resolveSnapshotRoot(
      workspaceFolder.uri.fsPath,
      settings.snapshotFolderName
    );
  } catch (error) {
    vscode.window.showErrorMessage(
      `UntitledTab: ${getErrorMessage(error)}`
    );
    return;
  }

  const timestamp = getTimestamp();

  const snapshotDir = path.join(snapshotRoot, timestamp);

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
      if (!settings.closeFilesAfterSave) {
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
