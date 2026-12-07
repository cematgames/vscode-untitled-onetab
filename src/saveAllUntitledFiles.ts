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
import {
  closeUntitledTabs,
  findViewColumns,
  openNextToUntitledTabs
} from './editorTabs';
import { getSettings, resolveSnapshotRoot } from './config';

export async function saveAllUntitledFiles(): Promise<void> {
  const documents = vscode.workspace.textDocuments.filter(
    document =>
      document.uri.scheme === 'untitled' &&
      document.getText() !== ''
  );

  if (documents.length === 0) {
    vscode.window.showInformationMessage(
      'No untitled documents with content to snapshot.'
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

  // Sequential on purpose: stop at the first failure.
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

      // Read before the untitled tabs are closed.
      const viewColumns = findViewColumns(document.uri);

      // 'wx' fails instead of overwriting an existing file.
      await fs.writeFile(destination, content, {
        encoding: 'utf8',
        flag: 'wx'
      });

      // The untitled tab is only closed after this passes.
      await verifyWrittenFile(destination, content);

      if (!settings.reopenFileAfterSnapshot) {
        await closeUntitledTabs(document, content);
      } else {
        const savedDocument = await vscode.workspace.openTextDocument(
          destinationUri
        );

        if (
          savedDocument.uri.scheme !== 'file' ||
          savedDocument.isDirty ||
          savedDocument.uri.fsPath !== destinationUri.fsPath
        ) {
          throw new Error(
            `Saved editor verification failed: ${filename}`
          );
        }

        if (settings.reopenFileInPlace) {
          await openNextToUntitledTabs(document, savedDocument);
          await closeUntitledTabs(document, content);
        } else {
          await closeUntitledTabs(document, content);

          for (const viewColumn of viewColumns) {
            await vscode.window.showTextDocument(savedDocument, {
              viewColumn,
              preview: false,
              preserveFocus: true
            });
          }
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
