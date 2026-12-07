# Untitled OneTab

Got a pile of `Untitled-1`, `Untitled-2`, … tabs full of notes, snippets and scratch code?
**Untitled OneTab** saves all of them into your workspace in one go, so nothing gets lost.

It is inspired by the [OneTab](https://www.one-tab.com/) browser extension and tries to keep things simple. There is also a similar VS Code extension with different features: [hsqStephenZhang.better-vscode-onetab](https://marketplace.visualstudio.com/items?itemName=hsqStephenZhang.better-vscode-onetab).

## What it does

When you run the command, every open untitled tab with content is:

1. saved as a real file in a new, timestamped snapshot folder in your workspace,
2. checked, to make sure the file on disk matches what was in the editor,
3. closed, or replaced by the saved file if you want to keep working on it.

Empty untitled tabs are skipped and left open.

Example result:

```
my-project/
└── .snapshot/
    └── onetab/
        └── 2026-12-07_14-30-45-123/
            ├── Untitled-1.js
            ├── Untitled-2.py
            ├── Untitled-3.json
            └── Untitled-4.md
```

Each run creates its own folder, so earlier snapshots are never overwritten.

## Usage

1. Open a folder or workspace in VS Code
2. Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`)
3. Run `UntitledTab: Save All Untitled Files`

A message tells you how many files were saved and where.

## File names

- Each file keeps its untitled name, for example `Untitled-3`.
- The file extension comes from the tab's language mode: JavaScript → `.js`, Python → `.py`, Markdown → `.md`, Plain Text → `.txt`, and so on.
- For a language without a built-in mapping, the language ID is used as the extension. If that isn't usable, `.txt` is used.
- If two tabs would get the same name, a number is added (`Untitled-1-2.txt`).

Tip: set the language mode of a tab (bottom-right corner of the status bar) before taking a snapshot to get the right extension.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `untitledOneTab.snapshotFolderName` | `.snapshot/onetab` | Folder where snapshots are created, relative to your workspace folder. Can be nested, for example `notes/untitled`. It must stay inside the workspace folder. |
| `untitledOneTab.reopenFileAfterSnapshot` | `false` | When `true`, each saved file reopens in the editor group of its untitled tab. When `false`, the untitled tabs are only closed. |
| `untitledOneTab.reopenFileInPlace` | `false` | When `true`, each saved file reopens at the exact tab position of its untitled tab, if possible. Editors flicker during the snapshot, see [Good to know](#good-to-know). Only used when `reopenFileAfterSnapshot` is `true`. |

Open **Settings** and search for *Untitled OneTab* to change them, or add them to `settings.json`:

```json
{
  "untitledOneTab.snapshotFolderName": "notes/untitled",
  "untitledOneTab.reopenFileAfterSnapshot": true,
  "untitledOneTab.reopenFileInPlace": true
}
```

You may want to add your snapshot folder to `.gitignore`.
Or add it to your **global Git ignore file**:
```sh
git config --global core.excludesFile ~/.gitignore
echo ".snapshot/onetab/" >> ~/.gitignore
```

If you already have a global ignore file, add the line there instead of changing `core.excludesFile`. Replace `.snapshot/onetab` with your `snapshotFolderName` if you changed it.

## Good to know

- **Why `reopenFileInPlace` flickers:** VS Code's extension API has no way to open an editor at a given tab position. A new editor always opens next to the *active* tab. So each untitled tab is activated, the saved file is opened right beside it, and then the untitled tab is closed. Without this setting, nothing is activated and there is no flicker, but the saved file opens wherever VS Code places new editors in that group.
- **A workspace folder is required.** Without an open folder, the command shows an error and saves nothing.
- **Multi-root workspaces:** if the workspace has more than one folder, snapshots always go into the *first* one.
- **Snapshots are manual only.** Nothing is saved automatically.
- **Safe on errors:** an untitled tab is only closed after its file has been written and checked. If something goes wrong, the snapshot stops at that file. Files already saved stay saved, the remaining tabs are left untouched, and **Show Details** in the error message explains what happened.

## License

See [LICENSE](LICENSE).
