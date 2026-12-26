# Troubleshooting

[简体中文](zh-CN/troubleshooting.md)

## The Zotero tab does not appear in WPS

1. Confirm the installed file exists: `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm`.
2. Close **all** WPS Writer windows completely (check Task Manager for any visible `wps.exe` window), then start WPS Writer again. Background `wps.exe` processes without a window are WPS cloud helpers; the installer ignores them, but the template is loaded when a new Writer document window starts.
3. Make sure no conflicting template or add-in is present (see below).
4. **WPS crash guard:** if WPS crashed or was force-killed while `ZotWisp.dotm` was loaded, WPS may add the template path to:
   `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls`.
   With WPS closed, export the key for backup (for example `reg export "HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls" backup.reg`), then remove the value whose name is the full path to `...\startup\ZotWisp.dotm` using Registry Editor or `reg delete` with the exact value name. Restart WPS. The installer only warns about this entry; it never edits the registry automatically.
5. WPS may run an automatic repair/update on first start and restart after several seconds. If the tab is missing right after installation, wait, close WPS completely, and reopen it (or restart Windows).
6. Confirm WPS is 12.1 or newer and has the JSA macro environment. Very old versions or stripped enterprise builds may not load JSA startup templates.
7. If you manually edited the generated macro, a "WPS 宏编辑器" dialog may report `语法错误：函数外不能使用赋值表达式，变量初始化和函数调用`. WPS only permits top-level function declarations in templates. Run `npm run build` to regenerate instead of editing the macro by hand.

## "Enable macros" prompt or a second Zotero tab appears

A Microsoft Word VBA `Zotero.dotm` is present at `%APPDATA%\Microsoft\Word\Startup\Zotero.dotm`. WPS loads it and asks to enable macros, but WPS Personal without VBA cannot run it. Close WPS, back up/move that file (for example with `.\scripts\install.ps1 -MoveWordTemplate`), and restart WPS. To prevent Zotero from reinstalling it, exit Zotero, back up `prefs.js`, add `user_pref("extensions.zoteroWinWordIntegration.skipInstallation", true);`, and restart Zotero. If you use Microsoft Word and need its plugin, keep the file and accept that WPS will also see it.

## Installer says "Installation blocked by conflicts"

- **Word template conflict:** pass `-MoveWordTemplate` to back up `Zotero.dotm` to `%APPDATA%\ZotWisp\Backup`, or move it manually while WPS and Word are closed.
- **Legacy `jsaddons` conflict:** find `%APPDATA%\kingsoft\wps\jsaddons`, remove the old Zotero add-in folder, and remove its entry from `publish.xml`. ZotWisp never modifies `jsaddons` automatically. `-IgnoreConflicts` lets installation continue without deleting anything, but duplicate tabs or conflicting behavior may remain.
- **Other Zotero `.dotm` in the WPS startup folder:** move it out; only `ZotWisp.dotm` should remain for ZotWisp.

## Installer refuses to run because WPS is running

Close every visible WPS Writer window and run the installer again. The check looks only at `wps.exe` processes with a visible main window, so background cloud helpers do not block installation. `-SkipProcessCheck` exists for tests/advanced use only.

## Checksum mismatch

Re-download the release assets. `SHA256SUMS.txt` must contain a line matching the artifact filename. If you built locally, run `npm run build` and pass `-ExpectedSha256` or use the `SHA256SUMS.txt` from `dist\release` after `npm run package:release`.

## WPS asks to allow loading kernel32.dll / advapi32.dll

This appears only on the custom-installation fallback path: the default `C:\Program Files\Zotero\zotero.exe` checks use WPS `FileSystem` and never load native libraries. If Zotero lives elsewhere, WPS asks before allowing `ffi` to read environment variables and registry keys. Click **Allow once** or **Allow**. If you deny it, ZotWisp reports that Zotero was not found; restart WPS to try again. You can also simply install Zotero to a standard location. No network request is involved. Setting the environment variable `ZOTWISP_ZOTERO_PATH` to the full path of `zotero.exe` also works after allowing the prompt.

## Button click shows "Zotero was not found" or "Could not start Zotero"

- Start Zotero first and keep it running.
- Verify `zotero.exe` is installed and check the custom-folder note above.
- Make sure the alert is not caused by a failed `Shell` call (the second line includes the native error detail). In that case confirm the Zotero executable is not blocked by security software or a broken shortcut.
- No WPS global `OAAssist` or `cmd.exe` is used; do not attempt to launch Zotero through a command prompt from the macro.

## Zotero shows "Replace this Zotero field?"

The cursor is inside or adjacent to an existing Zotero field when running **Add/Edit Bibliography** (or another insert command). Move the cursor to an empty paragraph away from Zotero fields and click again. This is official Zotero behavior.

## Refresh says a citation must be inserted first

The document has no Zotero citations yet. Insert a citation first; this is normal official Zotero behavior.

## Unlink Citations seems to do nothing on the first click

Testing showed an occasional timing issue where the first unlink needed a retry. Wait a second and click **Unlink Citations** again. Back up documents before unlinking because fields are replaced by static text.

## Text looks wrong after switching citation styles

Use **Refresh** after changing styles or editing library metadata. Style/language changes are processed by Zotero; report CSL style output issues to the Zotero project. Ensure the Zotero library is running and not showing a blocking dialog.

## `Add Note` / `Add Annotation` do nothing useful

These commands need notes/annotations in the Zotero library and were not exercised in the automated v0.1 environment because they require such library items. They are delegated to Zotero unchanged; if they fail, check whether official Zotero Word integration behaves the same.

## Uninstall

Close all WPS Writer windows, then run `.\scripts\uninstall.ps1` or delete `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` and any stale `~$*.dotm` files in that folder. Uninstallation does not touch other templates, `jsaddons`, or Zotero settings.

## Privacy when asking for help

Before posting logs or screenshots, remove your name, email, Windows username, real document paths, machine name, Zotero profile name, and real library items. Use synthetic examples such as `Example Author (2024)` and placeholders such as `%APPDATA%` and `C:\Users\<name>`.
