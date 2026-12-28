# Development Guide

[简体中文](zh-CN/development.md)

## Prerequisites

- Windows 10/11 (development and CI run on `windows-latest`).
- Node.js 24 LTS (see `.nvmrc`) and npm 11+.
- PowerShell 7 (`pwsh`) and Windows PowerShell 5.1 for installer checks.
- Pester 5.5+ and PSScriptAnalyzer for PowerShell tests (install into CurrentUser in development).
- Optional: WPS Writer 12.1+ and Zotero desktop 9.x/11.x for manual E2E.

```powershell
npm ci
npm run ci
```

## Commands

| Command                                   | Purpose                                                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run format` / `npm run format:check` | Apply / verify Prettier formatting (English/Chinese Markdown, JS/MJS, YAML, JSON).                                |
| `npm run lint`                            | ESLint 9 flat config; enforces security rules for macro source (`no-eval`, forbidden globals, restricted syntax). |
| `npm run typecheck`                       | `tsc --noEmit` with `checkJs` in strict mode for runtime and build code.                                          |
| `npm run test:unit`                       | Node built-in test runner for unit tests.                                                                         |
| `npm run test:coverage`                   | Unit tests with V8 coverage and thresholds (lines/functions >= 95%, branches >= 90%, only `src/**`).              |
| `npm test`                                | Unit + contract + artifact tests (including VM-sandboxed macro execution).                                        |
| `npm run build`                           | Bundle the macro and generate `dist\ZotWisp.dotm`; self-verifies before writing.                                  |
| `npm run verify`                          | Independently verify `dist\ZotWisp.dotm` against `package.json`.                                                  |
| `npm run package:release`                 | Create release zip, CycloneDX SBOM, and SHA-256 checksums under `dist\release`.                                   |
| `npm run release:prepare -- <version>`    | Bump `package.json` / `package-lock.json` after adding the matching `CHANGELOG.md` section.                       |
| `npm run audit:privacy`                   | Scan Git-tracked text files for concrete user paths, emails, and secret patterns.                                 |
| `npm run ci`                              | Local CI mirror: format check, lint, typecheck, privacy audit, coverage, tests, build, verify, package.           |

PowerShell installer checks:

```powershell
Import-Module Pester -MinimumVersion 5.5.0
Invoke-ScriptAnalyzer -Path scripts -Recurse -Severity Warning, Error
Invoke-Pester -Path tests\pester -Output Detailed -CI
```

## Repository layout

```text
src/shared/protocol.js          command/button contract
src/macro/                      runtime modules (ES5 syntax, ESM bundling)
src/ribbon/ribbon.config.mjs    static ribbon groups, labels, sizes
src/template/                   readable OOXML parts (no binary base template)
scripts/lib/                    build, verification, packaging, privacy helpers
scripts/*.mjs                   CLI entry points
scripts/install.ps1             user installer (PS 5.1+, bilingual output)
scripts/uninstall.ps1           user uninstaller
tests/unit/                     pure unit tests
tests/contract/                 ribbon <-> protocol contract tests
tests/artifact/                 artifact, verifier, packaging, VM tests
tests/pester/                   installer/uninstaller tests
tests/e2e/                      manual acceptance checklist
docs/                           bilingual architecture/development/testing/release/ADR docs
```

## Coding standards

- Runtime/build source is modern ESM with JSDoc types checked by `tsc --checkJs`; tests are ESM `.mjs` executed by `node:test`.
- Macro runtime files (`src/shared`, `src/macro`) must stay ES5-syntax only: `var`, `function`, no classes, no arrows, no default parameters, no optional catch binding, no `const`/`let`, no `?.`/`??`/spread. esbuild only bundles modules; Acorn rejects non-ES5 output.
- **WPS template rule:** macro code may contain only top-level function declarations. The lazy loader in `scripts/lib/macro-bundle.mjs` owns all initialization. `verifyDotm` enforces this rule.
- Only `src/macro/jsa-host.js` may reference WPS globals; ESLint declares them only for that file.
- Bilingual messages live in `src/macro/messages.js`; documentation changes update both English and Simplified Chinese files.
- Macro code must never add `eval`, `new Function`, network APIs, `cmd.exe`, PowerShell, ActiveX, `CreateObject`, or external COM automation. `scripts/lib/policy.mjs` is the enforcement point.
- ZIP output is produced only by `scripts/lib/zip.mjs` (fixed timestamps, forward-slash paths, no extra fields) to keep builds reproducible.
- PowerShell scripts must work on Windows PowerShell 5.1 and PowerShell 7, stay UTF-8 with BOM + CRLF, pass PSScriptAnalyzer at Warning/Error, and never modify the registry or Zotero preferences automatically.

## Adding or changing a ribbon button

1. Update `BUTTONS`/`COMMANDS` and `COMMAND_BY_CONTROL_ID` in `src/shared/protocol.js`.
2. Update the groups/buttons in `src/ribbon/ribbon.config.mjs`; the generator requires the exact protocol order.
3. Keep the CustomUI static: no `imageMso`, no dynamic `getLabel`/`getImage` attributes until verified in WPS and documented in an ADR.
4. Update `EXPECTED_CONTENT_TYPES`/required relationships only if package parts change.
5. Run `npm test`, `npm run build`, `npm run verify`, then complete the WPS E2E checklist.

## Manual WPS smoke checks

- Close WPS completely before replacing `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm`. Background `wps.exe` entries without a visible window are WPS cloud helpers and are ignored by the installer; they do not block installation.
- If WPS is force-killed while the template is loaded, WPS may add the template path to `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls` and stop loading it. With WPS closed, export the key for backup and remove the value naming `...\startup\ZotWisp.dotm`. Prefer closing WPS normally during testing.
- The macro editor opening with `语法错误：函数外不能使用赋值表达式，变量初始化和函数调用` means top-level executable code leaked into `JDEData.bin`; fix the bundler, never hand-edit generated macros.
- WPS may ask to allow loading `kernel32.dll` / `advapi32.dll` only when testing a custom Zotero path (the standard paths avoid `ffi`).

## Local and GitHub workflow

The project is developed with a local Git flow; GitHub templates, rulesets, and workflows are kept ready for a remote.

1. Track each change as a work package in `ROADMAP.md` locally, or as a GitHub issue once hosted. Write scope, acceptance criteria, and test plan first.
2. Branch from `main`: `feat/<id>-slug`, `fix/<id>-slug`, `docs/`, `test/`, `chore/`, `ci/`, or `release/vX.Y.Z`.
3. Use Conventional Commits, e.g. `fix(macro): handle trailing slash in document path`.
4. Add failing-then-passing tests for behavior changes and update bilingual docs.
5. Run `npm run ci` and, for runtime/ribbon/build/installer changes, execute `tests/e2e/CHECKLIST.md`.
6. Locally merge with `git merge --no-ff` and a PR-style commit body (`Summary`, `Changes`, `Tests`, `Refs`, `Risk`). On GitHub open a PR using the template, pass required checks (review is optional under the solo-maintainer ruleset), and squash merge.
7. Release via [docs/release.md](release.md).

## Privacy rules

- Never commit names, personal emails, machine names, concrete `C:\Users\<name>` paths, Zotero profile names, real library items, or unredacted screenshots.
- Use placeholders: `%APPDATA%`, `%ProgramFiles%`, `C:\Users\<name>`, and synthetic entries like `Example Author (2024)`.
- `npm run audit:privacy` scans tracked text files and fails on concrete user paths, emails, private keys, and token-shaped strings. It reports only file/line/rule, never the value.
- Test data in unit tests must construct fake emails/paths in pieces so the scanner does not flag the test source itself.

## Toolchain notes

- Node 24 provides the built-in test runner and `--test-coverage-*` thresholds; no Jest/Vitest needed.
- esbuild is used only for bundling (not syntax lowering); macro source stays ES5.
- `fflate` is an independent ZIP reader used by the verifier and tests; the build uses the project's own deterministic ZIP writer.
- `@xmldom/xmldom` 0.9 uses `onError` and throws `ParseError` on fatal XML issues; `verifyDotm` treats that as a verification failure.
- GitHub Actions are pinned to commit SHAs; Dependabot updates pins weekly. See [github-settings.md](github-settings.md).
