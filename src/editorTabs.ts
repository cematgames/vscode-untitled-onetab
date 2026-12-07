import * as vscode from 'vscode';

function findTabs(documentUri: vscode.Uri): vscode.Tab[] {
  return vscode.window.tabGroups.all
    .flatMap(group => group.tabs)
    .filter(tab =>
      tab.input instanceof vscode.TabInputText &&
      tab.input.uri.toString() === documentUri.toString()
    );
}

export async function closeUntitledTabs(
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
