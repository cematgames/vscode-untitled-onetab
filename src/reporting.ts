import * as vscode from 'vscode';

export function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

let outputChannel: vscode.OutputChannel | undefined;

export function getOutputChannel(): vscode.OutputChannel {
  if (!outputChannel) {
    outputChannel = vscode.window.createOutputChannel('Untitled OneTab');
  }

  return outputChannel;
}
