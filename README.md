# ZotWisp

[简体中文](README.zh-CN.md)

**A minimal, offline, open-source Windows integration that brings Zotero citations to WPS Writer through one JSA macro template.**

ZotWisp adds a **Zotero** tab with seven buttons to WPS Writer. Each button launches the local Zotero executable with Zotero's official `WinWord` integration command. Zotero itself performs all citation lookup, CSL rendering, bibliography formatting, and document field editing through its official COM integration library. ZotWisp does not use VBA, WPS `jsaddons`, HTTP, Python, or Node at runtime.

> ZotWisp is an independent community project. It is not affiliated with or endorsed by Zotero or Kingsoft. Zotero and WPS are trademarks of their respective owners.

## Features

- Single distributable artifact: `ZotWisp.dotm` (a plain-text OOXML package with a readable JSA macro and static CustomUI ribbon).
- Seven buttons matching the official Zotero Word integration: **Add/Edit Citation**, **Add/Edit Bibliography**, **Add Note**, **Add Annotation**, **Document Preferences**, **Refresh**, and **Unlink Citations**.
- Text-only buttons in v0.1; no `imageMso` references that WPS cannot render.
- No network access, telemetry, auto-update, online login, or non-citation features.
- Bilingual English/Simplified Chinese runtime prompts; English UI labels.
- Deterministic, reproducible `.dotm` build from repository sources (no binary base template).
- Runs without administrator rights, without VBA, and without modifying Zotero preferences.

## Requirements

| Item             | Requirement                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Operating system | Windows 10 or 11 (x64). Windows 10 is not yet tested by maintainers.                                                                                                                       |
| WPS Office       | WPS Writer 12.1 or later with the JSA macro environment. Verified on WPS Office 12.1.0.30321 (32-bit, Chinese Personal edition, no VBA runtime). 64-bit and English editions are untested. |
| Zotero           | Zotero desktop 9.x or 11.x installed locally. Verified with Zotero 9.0.3 and 11.0 (64-bit), whose WinWord integration protocol is unchanged.                                               |
| Microsoft Word   | Not required.                                                                                                                                                                              |
| Node.js          | Node.js 24 LTS is needed only for contributors, building, and tests, not for using the installed template.                                                                                 |

Always **start Zotero and keep it running** before clicking a ZotWisp button. The plugin starts `zotero.exe` with integration arguments; Zotero handles the dialogs and edits the document.

## Install

### Option A: release zip (recommended)

1. Download `ZotWisp-<version>.zip` and `SHA256SUMS.txt` from the GitHub Releases page.
2. Verify the checksum in PowerShell before extracting:

   ```powershell
   Get-FileHash .\ZotWisp-<version>.zip -Algorithm SHA256
   Get-Content .\SHA256SUMS.txt
   ```

3. Close all WPS Writer windows and Zotero.
4. Extract the zip to a temporary folder and run the installer from PowerShell 7 or Windows PowerShell 5.1:

   ```powershell
   pwsh -File .\install.ps1
   ```

   The installer verifies `ZotWisp.dotm` against `SHA256SUMS.txt` next to it, checks for conflicting templates/add-ins, and copies the template to:

   ```text
   %APPDATA%\kingsoft\wps\startup\ZotWisp.dotm
   ```

   Optional installer switches:

   | Switch                   | Purpose                                                                                                           |
   | ------------------------ | ----------------------------------------------------------------------------------------------------------------- |
   | `-ArtifactPath <path>`   | Use a specific `ZotWisp.dotm` (defaults to the file beside the script or `dist\ZotWisp.dotm` in a clone).         |
   | `-MoveWordTemplate`      | Back up a conflicting Microsoft Word `Zotero.dotm` to `%APPDATA%\ZotWisp\Backup` and remove it from Word Startup. |
   | `-IgnoreConflicts`       | Proceed past detected conflicts without moving or deleting anything.                                              |
   | `-ExpectedSha256 <hash>` | Verify an explicit SHA-256 instead of reading `SHA256SUMS.txt`.                                                   |
   | `-WhatIf`                | Show what would happen without changing files.                                                                    |

5. Start WPS Writer. A **Zotero** tab with seven buttons should appear in the ribbon. No "enable macros" prompt appears under WPS's default macro settings.

### Option B: build and install from source

```powershell
git clone https://github.com/doladola/ZotWisp.git
cd ZotWisp
npm ci
npm run ci
.\scripts\install.ps1
```

`npm run ci` runs formatting, linting, type checking, the privacy audit, unit/contract/artifact tests with coverage, PowerShell installer tests are run separately with Pester, then builds `dist\ZotWisp.dotm`, verifies it, and packages release assets in `dist\release`.

### Option C: manual copy

Close WPS, then copy `dist\ZotWisp.dotm` (or `ZotWisp.dotm` from a release zip) to:

```text
%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm
```

`%APPDATA%\kingsoft\wps\startup` is an auto-run trust location. Only place templates from trusted, checksum-verified sources there.

## Coexisting templates and add-ins

WPS loads templates from `%APPDATA%\kingsoft\wps\startup` and can also load Microsoft Word startup templates. Two legacy integrations conflict with ZotWisp:

1. **Microsoft Word VBA `Zotero.dotm`** at `%APPDATA%\Microsoft\Word\Startup\Zotero.dotm`.
   - WPS loads this VBA template and may ask to enable macros, but WPS Personal without VBA cannot run it. It also adds a second Zotero tab or interferes with ZotWisp.
   - Let `install.ps1 -MoveWordTemplate` move it to `%APPDATA%\ZotWisp\Backup`, or move/rename it manually.
   - To stop Zotero from reinstalling the Word template, exit Zotero, back up `prefs.js` in your Zotero profile, and add the line
     `user_pref("extensions.zoteroWinWordIntegration.skipInstallation", true);`
     near the end of `prefs.js`. Restart Zotero. If you also use Microsoft Word and want the official Word plugin, keep `Zotero.dotm` in Word Startup and accept the coexistence warning in WPS instead.
2. **Legacy Zotero `jsaddons` add-ins** under `%APPDATA%\kingsoft\wps\jsaddons` (for example a `Zotero-Jsa` folder or a `publish.xml` line mentioning Zotero).
   - Uninstall the old add-in manually and remove its entry from `publish.xml` before installing ZotWisp.
   - ZotWisp never modifies or deletes `jsaddons`; the installer detects the conflict and stops unless `-IgnoreConflicts` is supplied.

## Usage

Open a document in WPS Writer and click the **Zotero** tab:

| Button                    | What happens (via Zotero's official WinWord agent)                                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Add/Edit Citation**     | Opens Zotero's citation dialog (on a new document, Zotero first asks for document preferences and citation style). Accepting inserts a real `ADDIN ZOTERO_ITEM CSL_CITATION` field. |
| **Add/Edit Bibliography** | Inserts or edits the `ADDIN ZOTERO_BIBL CSL_BIBLIOGRAPHY` field. Place the cursor away from existing Zotero fields; Zotero may otherwise ask "Replace this Zotero field?".          |
| **Add Note**              | Inserts a Zotero note citation. Requires notes in your Zotero library; this flow has not been exercised in automated tests and is verified only when matching library data exists.  |
| **Add Annotation**        | Inserts a Zotero annotation citation. Requires annotations in your Zotero library and is likewise untested without such data.                                                       |
| **Document Preferences**  | Opens Zotero's document preferences dialog (citation style and language). Changing the style updates citations and bibliography.                                                    |
| **Refresh**               | Refreshes all Zotero fields. With no citations in the document, Zotero shows its normal message that a citation must be inserted first.                                             |
| **Unlink Citations**      | Removes Zotero fields and leaves formatted text. Back up the document first. Retry once if WPS/Zotero appears unresponsive on the first attempt.                                    |

The macro reads only the active document's `Path` and `Name` and never edits document content itself. Zotero edits the document through COM. Zotero's dialogs and citation styles are part of Zotero, not ZotWisp.

### Zotero in a non-default folder

By default ZotWisp checks `C:\Program Files\Zotero\zotero.exe` and `C:\Program Files (x86)\Zotero\zotero.exe` using WPS's built-in `FileSystem` API. No native library is loaded for default installations.

If neither path exists, ZotWisp falls back to environment variables and the standard Windows App Paths / Zotero registry keys. That fallback uses WPS's JSA `ffi` bridge, so **WPS may ask once for permission to load Windows system libraries (`kernel32.dll` / `advapi32.dll`)**. Click **Allow** or **Allow once** to let it locate Zotero. The fallback also honours an environment variable `ZOTWISP_ZOTERO_PATH` pointing to `zotero.exe`. Nothing is downloaded and no network request is made.

## Uninstall

1. Close all WPS Writer windows.
2. Run from an extracted release zip or clone:

   ```powershell
   pwsh -File .\uninstall.ps1
   ```

   This removes `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` and stale `~$*.dotm` lock files in that folder. It does not touch other templates, `jsaddons`, or Zotero settings.

3. Restart WPS Writer.
4. Optional: restore `Zotero.dotm` from `%APPDATA%\ZotWisp\Backup` if you moved it during installation.

## Troubleshooting

See [docs/troubleshooting.md](docs/troubleshooting.md) for detailed guidance. Common checks:

- **No Zotero tab:** close all WPS windows completely and restart. Check that `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` exists and no other Zotero template is present.
- **WPS crash guard disabled the template:** after a forced kill or crash while the template is loaded, WPS may add it to `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls`. With WPS closed, export that registry key, then delete the value naming `...\startup\ZotWisp.dotm`; restart WPS.
- **A "WPS 宏编辑器" syntax error appears:** this happens if a modified macro contains statements outside functions. WPS JSA startup templates allow only top-level function declarations; rebuild with `npm run build`.
- **Alert about Zotero not found or Shell failure:** start Zotero first, confirm `zotero.exe` is installed, and check the custom-folder note above.
- **"Replace this Zotero field?" or "Insert a citation first":** these are official Zotero messages; move the cursor to a safe location or add a citation first.

## Security and privacy

- No network requests, telemetry, auto-update, online accounts, or third-party runtime dependencies.
- The only external action is launching the local `zotero.exe` with a fixed set of seven commands and the active document path/name.
- The generated macro is unminified, ES5-readable, parsed and policy-checked during build; `eval`, `new Function`, network APIs, `cmd.exe`, and PowerShell are forbidden.
- Releases ship with `SHA256SUMS.txt`, a CycloneDX SBOM, and GitHub build provenance attestations. Artifacts are not Authenticode-signed; verify checksums.
- See [SECURITY.md](SECURITY.md) for the full security model and reporting process.

## Verified environment and known limitations

- Verified on WPS Office 12.1.0.30321 (32-bit, Chinese Personal, no VBA) with Zotero 11.0 on 64-bit Windows 11: installing from the release zip with SHA-256 verification, loading the template at startup without an "enable macros" prompt, rendering the **Zotero** tab with seven buttons, and clicking **Add/Edit Citation** in a document under a path containing spaces, Chinese characters, and parentheses to launch Zotero's official "Zotero - Document Preferences" dialog.
- Zotero's official WinWord agent performs the dialogs and field edits (citation, bibliography, style change, refresh, unlink). Run [tests/e2e/CHECKLIST.md](tests/e2e/CHECKLIST.md) with synthetic library items for each release to verify those library-dependent flows on your WPS and Zotero versions. The v0.1.0 environment record is in [tests/e2e/RESULTS-v0.1.0.md](tests/e2e/RESULTS-v0.1.0.md).
- **Not tested in the v0.1.0 environment run:** full library-dependent citation/bibliography insertion, `Add Note` / `Add Annotation` (require notes/annotations), endnote citations, complex Track Changes histories, WPS 64-bit, English WPS, Windows 10, large documents, and every locale for the custom-path `ffi` fallback.
- Unsaved documents send only the document name (matching Zotero's official VBA behavior); behavior depends on Zotero and has not been fully verified.
- The ribbon is text-only in v0.1. Original icons may be added later after verifying WPS renders local PNG images reliably.
- Unlink Citations occasionally needed a second attempt in testing because of timing; retry once if nothing changes.
- Zotero's `extensions.zotero.httpServer.localAPI.enabled` setting is **not used** and does not need to be enabled.
- Microsoft Word coexists only with warnings: WPS loads the Word VBA `Zotero.dotm` from Word Startup and it conflicts. See the coexistence section.

The complete manual acceptance matrix lives in [tests/e2e/CHECKLIST.md](tests/e2e/CHECKLIST.md).

## Development

- [CONTRIBUTING.md](CONTRIBUTING.md) — contribution rules and local workflow
- [docs/architecture.md](docs/architecture.md) — runtime, build, and trust architecture
- [docs/development.md](docs/development.md) — tooling, commands, and coding standards
- [docs/testing.md](docs/testing.md) — test layers, coverage gates, and E2E process
- [docs/release.md](docs/release.md) — release flow and verification
- [docs/github-settings.md](docs/github-settings.md) — repository rulesets, security settings, and Actions configuration
- [ROADMAP.md](ROADMAP.md) — work packages and non-goals

```powershell
npm ci
npm run ci
# PowerShell installer tests (requires Pester 5.5+ and PSScriptAnalyzer):
Invoke-Pester -Path tests\pester -Output Detailed -CI
```

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
