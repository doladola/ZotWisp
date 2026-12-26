# ZotWisp Manual E2E Acceptance Checklist

[English](README.md) | [简体中文 instructions](README.zh-CN.md)

Use this checklist on the candidate artifact built by the release pull request or by `npm run ci`. Every section marked **Required** must be executed on real WPS Writer and Zotero before merging a release PR. Record redacted results in the release PR; never include personal names, usernames, machine names, real document paths, Zotero profile names, or real library items.

## Candidate and environment

| Field                                                     | Value    |
| --------------------------------------------------------- | -------- |
| Candidate source (PR / commit)                            |          |
| Candidate `ZotWisp.dotm` SHA-256                          |          |
| WPS Office version, architecture, edition, language       |          |
| Zotero version and architecture                           |          |
| Windows version                                           |          |
| Clean profile/test account used?                          | yes / no |
| Conflicts removed (Word `Zotero.dotm`, legacy `jsaddons`) |          |

## Preconditions

- [ ] WPS Writer has no VBA runtime and no legacy Zotero JSA add-in under `%APPDATA%\kingsoft\wps\jsaddons`.
- [ ] `%APPDATA%\Microsoft\Word\Startup\Zotero.dotm` is absent or moved aside.
- [ ] A synthetic Zotero library item exists (for example `Example Author (2024)`, title `Synthetic Paper One`, type Journal Article) plus a second synthetic item for multi-citation tests.
- [ ] Test documents are saved in a temporary folder whose path contains spaces, non-ASCII characters, and parentheses (for example `D:\Test Docs\论文 (2026)\`).
- [ ] The Zotero local API setting (`extensions.zotero.httpServer.localAPI.enabled`) is left at its default/off state to confirm it is not required.
- [ ] Start Zotero and keep it running before clicking any Zotero button. Use synthetic library data only.

## E2E-01 Installation and ribbon loading (Required)

1. Run `install.ps1` from the extracted release zip candidate (or the repository clone) with all WPS windows closed.
2. Verify the installer prints the verified SHA-256, installs `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm`, and exits with code 0.
3. Start WPS Writer and open a blank document.

Expected:

- [ ] No "enable macros" (启用宏) prompt appears under default WPS macro settings.
- [ ] A **Zotero** tab appears in the ribbon next to the default WPS tabs.
- [ ] The tab shows exactly these seven buttons: **Add/Edit Citation**, **Add/Edit Bibliography**, **Add Note**, **Add Annotation**, **Document Preferences**, **Refresh**, **Unlink Citations**. No extra/unexpected buttons.
- [ ] No `?` glyph or missing-icon artifact appears (v0.1 is text-only).
- [ ] No macro-editor or syntax-error dialog appears (`函数外不能使用赋值表达式...` must not occur).

Result: PASS / FAIL — Notes:

## E2E-02 Add/Edit Citation (Required)

1. In the blank saved document, click **Add/Edit Citation**.
2. If Zotero shows "Zotero - Document Preferences" (文档首选项), choose a numeric style (for example IEEE or Nature) and confirm.
3. In the citation dialog, select the synthetic item and accept.

Expected:

- [ ] First use on a new document opens Zotero's document preferences, then the citation dialog.
- [ ] Document contains a Zotero field whose code begins with `ADDIN ZOTERO_ITEM CSL_CITATION`.
- [ ] Formatted citation appears, for example `[1]`.
- [ ] Zotero did not need the WPS local API setting.

Result: PASS / FAIL — Notes:

## E2E-03 Add/Edit Bibliography (Required)

1. Place the cursor in an empty paragraph away from the citation.
2. Click **Add/Edit Bibliography**.
3. Move the cursor inside or immediately next to the existing Zotero field and click **Add/Edit Bibliography** again.

Expected:

- [ ] A bibliography is inserted with field code beginning `ADDIN ZOTERO_BIBL CSL_BIBLIOGRAPHY`.
- [ ] The formatted bibliography contains the synthetic item (`Example Author`, title, etc.).
- [ ] When the cursor is inside/adjacent to a Zotero field, Zotero shows its own "Replace this Zotero field?" prompt; document text is not corrupted and the prompt can be cancelled.

Result: PASS / FAIL — Notes:

## E2E-04 Document Preferences, style change, and Refresh (Required)

1. Click **Document Preferences**.
2. Select `APA 7th edition` (or any author-date style) and confirm.
3. Click **Refresh** with citations present.
4. Open a new empty document with no citations and click **Refresh**.

Expected:

- [ ] Document Preferences opens Zotero's preferences dialog.
- [ ] After confirming APA 7th, in-text citations change from numeric to author-date form (for example `(Example, 2024)`) and the bibliography changes to APA formatting.
- [ ] Explicit **Refresh** succeeds with no error dialog in a document containing citations.
- [ ] **Refresh** in an empty document shows Zotero's normal message that a citation must be inserted first; no crash and no WPS error.

Result: PASS / FAIL — Notes:

## E2E-05 Unlink Citations (Required)

1. Save a copy of the document containing plain Zotero fields for repeatability.
2. Click **Unlink Citations**. If nothing changes immediately, wait one second and click once more (known timing limitation).
3. Count fields (for example in WPS field/selection tools or via a test script) and inspect text.

Expected:

- [ ] Zotero fields are removed (`Fields=0` in the test document).
- [ ] Formatted in-text citation and bibliography text remain as plain text.
- [ ] Repeating the flow on two additional copies produces the same result (record whether the first attempt ever needed a retry).

Result: PASS / FAIL — Notes:

## E2E-06 Footnote citations (Required)

1. Insert a footnote in the test document.
2. Place the cursor inside the footnote, click **Add/Edit Citation**, accept the synthetic item.
3. Move the cursor back to the body and click **Refresh**.

Expected:

- [ ] The citation field is created inside the footnote (not the body).
- [ ] Refresh from the body succeeds and the footnote citation remains intact.

Result: PASS / FAIL — Notes:

## E2E-07 Track Changes / revisions (Required)

1. Enable Track Revisions in the test document (WPS Review → Track Changes).
2. Place the cursor in the body, click **Add/Edit Citation**, accept the synthetic item.
3. Click **Refresh**.

Expected:

- [ ] Citation insertion succeeds while Track Changes is enabled.
- [ ] Track Revisions remains enabled; no unexpected markup/revision explosion (`Revisions.Count=0` for a simple insertion), field remains intact.
- [ ] Refresh succeeds with Track Changes enabled.

Result: PASS / FAIL — Notes:

## E2E-08 Multiple documents (Required)

1. Open at least four documents (A, B, C, D) in WPS.
2. Activate document B and click **Add/Edit Citation**, accept an item.

Expected:

- [ ] Only the active document B receives the citation field.
- [ ] Documents A, C, and D receive no fields and their content is unchanged.

Result: PASS / FAIL — Notes:

## E2E-09 Save, close, reopen, and Refresh (Required)

1. In a document with citations and bibliography, save, close it completely, reopen it in WPS.
2. Click **Refresh**.

Expected:

- [ ] All Zotero fields survive save/close/reopen.
- [ ] Refresh succeeds after reopening without losing citations or bibliography.

Result: PASS / FAIL — Notes:

## E2E-10 Paths, non-ASCII names, and unsaved documents (Required)

1. Save a test document under a path containing spaces, Chinese characters, and parentheses; insert a citation.
2. Open a brand-new unsaved document (its `Path` is empty), click **Add/Edit Citation**, accept an item (or cancel if Zotero rejects it).

Expected:

- [ ] Citation flow works for the path with spaces/Unicode/parentheses.
- [ ] For the unsaved document, record the actual behavior: Zotero opens and inserts a citation using the document name, or shows an official error. No WPS crash and no broken command line quoting.

Result: PASS / FAIL — Notes:

## E2E-11 Error handling and custom Zotero path (Required)

1. On a clean test account/machine without Zotero installed, open a document and click any Zotero button.
2. With no WPS document open, click a Zotero button if the ribbon is accessible.
3. On a machine where Zotero is installed in a non-default folder (neither `C:\Program Files\Zotero` nor `C:\Program Files (x86)\Zotero`), click a button and observe the WPS library permission prompt; choose Allow once.

Expected:

- [ ] Missing Zotero shows the bilingual "Zotero was not found" alert; no WPS macro error or crash.
- [ ] Missing document shows the bilingual "Open a WPS Writer document first" alert.
- [ ] Custom-folder case shows WPS's permission prompt for `kernel32.dll` / `advapi32.dll`, then Zotero launches and works after allowing.
- [ ] A Shell failure shows the bilingual "Could not start Zotero" alert with the native error detail (no uncaught exception).

Result: PASS / FAIL — Notes:

## E2E-12 Installer conflicts, uninstall, and crash guard (Required)

1. Place a dummy file at `%APPDATA%\Microsoft\Word\Startup\Zotero.dotm` (on a test account) and run `install.ps1`.
2. Re-run with `-MoveWordTemplate`.
3. Create a fake `%APPDATA%\kingsoft\wps\jsaddons\Zotero-Jsa_1.0.0\manifest.json` and run `install.ps1`.
4. Run `uninstall.ps1` with WPS closed; check the startup folder.
5. If WPS adds the template to `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls` after a forced termination, follow the troubleshooting steps to re-enable it.

Expected:

- [ ] Default install blocks on the Word template conflict and leaves both files untouched.
- [ ] `-MoveWordTemplate` backs up the Word template to `%APPDATA%\ZotWisp\Backup` and installs `ZotWisp.dotm`.
- [ ] Legacy `jsaddons` conflict blocks by default and never deletes/modifies the add-in files.
- [ ] Uninstall removes only `ZotWisp.dotm` and `~$*.dotm` locks; other templates remain; WPS starts without a Zotero tab.
- [ ] Crash-guard registry value recipe in the troubleshooting guide restores template loading.

Result: PASS / FAIL — Notes:

## E2E-13 Library-dependent commands (Conditional)

Only when the test library contains synthetic notes and annotations:

- [ ] **Add Note** inserts a note citation in the document.
- [ ] **Add Annotation** inserts an annotation citation in the document.

If the library has no notes/annotations, record `NOT TESTED — no library data` and note it in the release PR. Do not add real notes to a real user library for testing.

Result: PASS / FAIL / NOT TESTED — Notes:

## E2E-14 Privacy and final checks (Required)

- [ ] Release artifact SHA-256 used for this run matches the candidate recorded above.
- [ ] `npm run ci` and Pester passed on the release PR/branch.
- [ ] No network connections originated from WPS/the macro during the run (optional observation; the script contains no network APIs).
- [ ] All evidence attached to the PR is redacted (no names, emails, usernames, real paths, real library items).
- [ ] Known limitations observed during the run are added to the release notes if any behavior differed.

Result: PASS / FAIL — Notes:

## Summary

| Section                                    | Result | Notes |
| ------------------------------------------ | ------ | ----- |
| E2E-01 Installation and ribbon             |        |       |
| E2E-02 Add/Edit Citation                   |        |       |
| E2E-03 Add/Edit Bibliography               |        |       |
| E2E-04 Preferences / style / Refresh       |        |       |
| E2E-05 Unlink Citations                    |        |       |
| E2E-06 Footnote citations                  |        |       |
| E2E-07 Track Changes                       |        |       |
| E2E-08 Multiple documents                  |        |       |
| E2E-09 Save/close/reopen                   |        |       |
| E2E-10 Paths and unsaved docs              |        |       |
| E2E-11 Error handling / custom path        |        |       |
| E2E-12 Installer / uninstall / crash guard |        |       |
| E2E-13 Notes/annotations (conditional)     |        |       |
| E2E-14 Privacy and final checks            |        |       |

Executed by: ____________________ Date: __________ Verdict: PASS / FAIL
