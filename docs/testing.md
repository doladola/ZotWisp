# Testing Strategy

[简体中文](zh-CN/testing.md)

## Layered verification

| Layer      | Location                 | Tool                                                                         | What it proves                                                                                                                                                                                                                                                         | Gate                                             |
| ---------- | ------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Unit       | `tests/unit/`            | `node:test`                                                                  | Protocol mapping, Windows quoting, path resolution, locator ordering/fallbacks, controller branches, bilingual messages, JSA host adapter with injected fakes, ZIP writer, JDEData XML round-trip, CustomUI generator, security policy, privacy scanner, release prep. | CI `npm run test:coverage` with thresholds       |
| Contract   | `tests/contract/`        | `node:test`                                                                  | Ribbon config and protocol share exact button ids, order, commands, and callback names.                                                                                                                                                                                | CI                                               |
| Artifact   | `tests/artifact/`        | `node:test` + fflate + xmldom + Acorn                                        | Deterministic build, independent verifier success, tamper matrix, release zip/SBOM/checksums, CLI scripts, and execution of the final bundled macro in a WPS-like Node `vm` sandbox.                                                                                   | CI                                               |
| PowerShell | `tests/pester/`          | Pester 5.5+ on PowerShell 7 and Windows PowerShell 5.1                       | Installer checksum verification, idempotent install, conflict blocking/backup/ignore, jsaddons detection, `-WhatIf`, uninstaller file preservation and lock cleanup.                                                                                                   | CI `installer` job (matrix `pwsh`, `powershell`) |
| Static     | repo-wide                | ESLint, Prettier, `tsc --checkJs`, `npm run audit:privacy`, PSScriptAnalyzer | Formatting, strict types, forbidden runtime APIs, concrete personal data/secrets, PowerShell style.                                                                                                                                                                    | CI                                               |
| Manual E2E | `tests/e2e/CHECKLIST.md` | Real WPS Writer + Zotero + synthetic document/library                        | WPS template loading, ribbon rendering, Zotero dialogs, document fields, style switching, refresh/unlink, footnotes, Track Changes, multiple documents, save/reopen.                                                                                                   | Required on the release PR before tagging        |

Hosted GitHub runners cannot run WPS or Zotero, so the manual checklist is a mandatory release gate. A self-hosted runner automation is a post-1.0 candidate, not part of v0.1 CI.

## Commands

```powershell
npm run test:unit
npm run test:coverage
npm test                 # unit + contract + artifact
npm run lint
npm run typecheck
npm run format:check
npm run audit:privacy
npm run build
npm run verify
npm run package:release

# PowerShell checks (requires Pester >= 5.5 and PSScriptAnalyzer)
Invoke-ScriptAnalyzer -Path scripts -Recurse -Severity Warning, Error
Invoke-Pester -Path tests\pester -Output Detailed -CI
```

## Coverage policy

- `npm run test:coverage` instruments `src/**` only and enforces ≥95% lines, ≥90% branches, ≥95% functions.
- Current coverage is above 99% lines and 97% branches; new code should keep function coverage at 100% for pure modules.
- `src/macro/jsa-host.js` is tested through injected runtime fakes (no mocking library) including FFI denial, thrown native errors, and cached failures.
- `src/macro/controller.js`, `locator.js`, `windows.js`, `command.js`, and `messages.js` are pure and have exhaustive branch tests.
- Artifact tests also execute the generated macro in a `vm` context with fake `Application`, `FileSystem`, `Shell`, and `alert` objects, covering lazy loading, caching, all seven buttons, missing document, missing Zotero (without `ffi`), Shell errors, and unsaved document names.

## Tamper matrix in `tests/artifact/verify.test.mjs`

`verifyDotm` is tested against intentionally broken packages: garbage ZIP, missing/extra parts, VBA payload, traversal entry names, malformed XML, wrong/missing content types, missing override targets, external/escaping/duplicate/incomplete relationships, missing `jdeExtension`, missing/extra/reordered buttons, wrong `onAction`/`onLoad`, `imageMso`/`getLabel` attributes, invalid sizes/labels, wrong project/module names, forbidden macro APIs, top-level variables, non-ES5 syntax, missing callbacks, empty/unparseable `JDEData.bin`, unresolved `{{VERSION}}`, missing/mismatched version metadata, and version mismatches.

## Manual E2E process

1. Build or download the candidate artifact from the pull request CI run and record its SHA-256.
2. Prepare a clean Windows test account or snapshot: WPS Writer with no VBA/add-ins, no `Zotero.dotm` in Word Startup, no Zotero entries under `%APPDATA%\kingsoft\wps\jsaddons`, Zotero running with synthetic library items.
3. Run the installer from the extracted release zip candidate; close WPS completely before installing.
4. Execute every section of [tests/e2e/CHECKLIST.md](../tests/e2e/CHECKLIST.md).
5. Attach a redacted result summary to the release PR: WPS version/edition, Zotero version, Windows version, artifact SHA-256, PASS/FAIL per section, and screenshots with personal paths/usernames removed. Never attach real library data.
6. Any runtime/ribbon/installer change requires the same checklist on its PR (`status/e2e-required`).

## Debugging tips

- `npm run build && npm run verify` prints the exact parts and SHA-256; compare with `tar -tf dist\ZotWisp.dotm`.
- `node scripts/lib/...` modules are ESM and can be imported from `node --input-type=module -e ...` for focused debugging.
- The VM sandbox test (`tests/artifact/macro-vm.test.mjs`) is the fastest way to reproduce a callback/quoting bug without WPS.
- Real WPS behavior that cannot be reproduced in the sandbox (ribbon rendering, macro editor errors, crash guard) is documented in [troubleshooting.md](troubleshooting.md).
