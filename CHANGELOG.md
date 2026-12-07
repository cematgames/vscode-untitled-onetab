# Changelog

## 0.0.1

First release.

- Command **UntitledTab: Save All Untitled Files** saves every open untitled tab into a timestamped snapshot folder in the first workspace folder.
- File extension is chosen from each tab's language mode.
- Each file is checked on disk before its untitled tab is closed. The snapshot stops at the first failure.
- Settings: `untitledOneTab.snapshotFolderName` and `untitledOneTab.closeFilesAfterSave`.
