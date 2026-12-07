import * as vscode from 'vscode';
import { saveAllUntitledFiles } from './saveAllUntitledFiles';

export function activate(context: vscode.ExtensionContext) {
  const command = vscode.commands.registerCommand(
    'untitledOneTab.saveAll',
    saveAllUntitledFiles
  );

  context.subscriptions.push(command);
}

export function deactivate() { }
