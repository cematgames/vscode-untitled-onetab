import * as vscode from 'vscode';

function findTabs(documentUri: vscode.Uri): vscode.Tab[] {
  return vscode.window.tabGroups.all
    .flatMap(group => group.tabs)
    .filter(tab =>
      tab.input instanceof vscode.TabInputText &&
      tab.input.uri.toString() === documentUri.toString()
    );
}

export function findViewColumns(
  documentUri: vscode.Uri
): vscode.ViewColumn[] {
  return [...new Set(
    findTabs(documentUri).map(tab => tab.group.viewColumn)
  )];
}

// The API cannot open an editor at a given tab position; a new editor
// opens next to the active one. So each untitled tab is activated and
// the saved file opened beside it, to take its place once it closes.
export async function openNextToUntitledTabs(
  document: vscode.TextDocument,
  savedDocument: vscode.TextDocument
): Promise<void> {
  for (const viewColumn of findViewColumns(document.uri)) {
    await vscode.window.showTextDocument(document, {
      viewColumn,
      preview: false
    });

    await vscode.window.showTextDocument(savedDocument, {
      viewColumn,
      preview: false
    });
  }
}

export async function closeUntitledTabs(
  document: vscode.TextDocument,
  expectedContent: string
): Promise<void> {
  // Make sure the editor was not changed since the content was
  // saved, so clearing and closing it cannot lose any edits.
  if (document.getText() !== expectedContent) {
    throw new Error(
      'Document changed during snapshot. The untitled tab was left open.'
    );
  }

  // tabGroups.close() shows a "Save changes?" prompt for a dirty
  // untitled document. An empty untitled document is not dirty, so
  // clear it first; its content is already saved and verified on disk.
  const edit = new vscode.WorkspaceEdit();

  edit.delete(
    document.uri,
    new vscode.Range(
      new vscode.Position(0, 0),
      document.lineAt(document.lineCount - 1).range.end
    )
  );

  if (!await vscode.workspace.applyEdit(edit) || document.getText() !== '') {
    throw new Error(
      'Could not clear the untitled document, so it was not closed.'
    );
  }

  if (document.isDirty) {
    // An untitled document with an associated file path stays dirty
    // when empty.
    await revertAndCloseUntitledTabs(document);
    return;
  }

  await vscode.window.tabGroups.close(findTabs(document.uri), true);

  if (findTabs(document.uri).length > 0) {
    throw new Error(
      'Some tabs of the untitled document could not be closed.'
    );
  }
}

// revertAndCloseActiveEditor acts on the active editor, so every tab
// is activated first and checked before it is closed.
async function revertAndCloseUntitledTabs(
  document: vscode.TextDocument
): Promise<void> {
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
