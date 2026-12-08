# Changelog

## 0.1.1

- No change in code, just testing VSX publish.

## 0.1.0

### Breaking changes

- `untitledOneTab.closeFilesAfterSave` is replaced by `untitledOneTab.reopenFileAfterSnapshot`, with the opposite meaning. Its default is `false`, so untitled tabs are now closed after a snapshot by default. If you used the old setting, set the new one instead.
- The default `untitledOneTab.snapshotFolderName` is now `.snapshot/onetab` (was `snapshot`). Earlier snapshots stay where they are; set `snapshotFolderName` to `snapshot` to keep using the old folder.

### Changes

- Empty untitled tabs are skipped and left open.
- Untitled tabs are closed without activating them, so editors no longer flicker during a snapshot.
- Saved files reopen in every editor group that showed the untitled tab, not just one.
- New setting `untitledOneTab.reopenFileInPlace` reopens each saved file at the exact tab position of its untitled tab. This activates each tab, so editors flicker.

## 0.0.1

First release.

- Command **UntitledTab: Save All Untitled Files** saves every open untitled tab into a timestamped snapshot folder in the first workspace folder.
- File extension is chosen from each tab's language mode.
- Each file is checked on disk before its untitled tab is closed. The snapshot stops at the first failure.
- Settings: `untitledOneTab.snapshotFolderName` and `untitledOneTab.closeFilesAfterSave`.
