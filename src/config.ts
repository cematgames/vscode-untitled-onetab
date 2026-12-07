import * as vscode from 'vscode';
import * as path from 'path';

const CONFIG_SECTION = 'untitledOneTab';

export interface Settings {
  snapshotFolderName: string;
  reopenFileAfterSnapshot: boolean;
  reopenFileInPlace: boolean;
}

export function getSettings(scope: vscode.Uri): Settings {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION, scope);

  return {
    snapshotFolderName: config.get<string>('snapshotFolderName', '.snapshot/onetab'),
    reopenFileAfterSnapshot: config.get<boolean>('reopenFileAfterSnapshot', false),
    reopenFileInPlace: config.get<boolean>('reopenFileInPlace', false)
  };
}

// Throws when the setting is empty, absolute, or points
// outside the workspace folder.
export function resolveSnapshotRoot(
  workspaceFolderPath: string,
  snapshotFolderName: string
): string {
  const folderName = snapshotFolderName.trim();

  if (!folderName) {
    throw new Error(
      'The "untitledOneTab.snapshotFolderName" setting is empty.'
    );
  }

  if (path.isAbsolute(folderName)) {
    throw new Error(
      'The "untitledOneTab.snapshotFolderName" setting must be a relative path.'
    );
  }

  const snapshotRoot = path.resolve(workspaceFolderPath, folderName);
  const relative = path.relative(workspaceFolderPath, snapshotRoot);

  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(
      'The "untitledOneTab.snapshotFolderName" setting must point to a folder inside the workspace folder.'
    );
  }

  return snapshotRoot;
}
