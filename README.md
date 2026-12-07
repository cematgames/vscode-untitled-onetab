# Untitled OneTab

Got a pile of `Untitled-1`, `Untitled-2`, … tabs full of notes, snippets and scratch code?
**Untitled OneTab** saves all of them into your workspace in one go, so nothing gets lost.

Inspired by the [OneTab](https://www.one-tab.com/) browser extension, there is also similar vscode extension [hsqStephenZhang.better-vscode-onetab](https://marketplace.visualstudio.com/items?itemName=hsqStephenZhang.better-vscode-onetab) with different features.

I tried to keep it simple.

## What it does

When you run the command, every open untitled tab is:

1. saved as a real file in a new, timestamped snapshot folder in your workspace,
2. checked, to make sure the file on disk matches what was in the editor,
3. replaced by the saved file, so you can keep working on it (or closed, if you prefer).

Example result:

```
my-project/
└── snapshot/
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
| `untitledOneTab.snapshotFolderName` | `snapshot` | Folder where snapshots are created, relative to your workspace folder. Can be nested, for example `.snapshots/untitled`. It must stay inside the workspace folder. |
| `untitledOneTab.closeFilesAfterSave` | `false` | When `false`, each saved file reopens where its untitled tab was. When `true`, the tabs are closed after saving. |

Open **Settings** and search for *Untitled OneTab* to change them, or add them to `settings.json`:

```json
{
  "untitledOneTab.snapshotFolderName": ".snapshots/untitled",
  "untitledOneTab.closeFilesAfterSave": true
}
```

You may want to add your snapshot folder to `.gitignore`.
Or you can add your **global ignore file** like:
```sh
git config --global core.excludesFile ~/.gitignore
echo "snapshot/20[0-9][0-9]-*" >> ~/.gitignore
```

## Good to know

- **A workspace folder is required.** Without an open folder, the command shows an error and saves nothing.
- **Multi-root workspaces:** if there are multiple folders added into workspace, snapshots always go into the *first* workspace folder.
- **Snapshots are manual only.** Nothing is saved automatically.
- **Safe on errors:** an untitled tab is only closed after its file has been written and checked. If something goes wrong, the snapshot stops at that file. Files already saved stay saved, the remaining tabs are left untouched, and **Show Details** in the error message explains what happened.

## License

See [LICENSE](LICENSE).
