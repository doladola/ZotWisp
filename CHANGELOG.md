# Changelog

All notable changes to ZotWisp are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Repository hygiene contract tests for rulesets, workflow SHA pinning, required check names, Dependabot, labels, issue chooser, and changelog/version alignment.
- Pester coverage for missing startup directories, explicit checksum files, and lock-only uninstall cleanup.

### Changed

- Runtime unit tests now cover every branch in `locator.js` and `jsa-host.js`; coverage gates are raised to 100% for lines, branches, and functions.
- Updated English and Simplified Chinese documentation for the hosted repository, private vulnerability reporting, Dependency Graph setup, and tooling versions.

## [0.1.0] - 2026-12-26

### Added

- Single JSA macro template `ZotWisp.dotm` with a static **Zotero** ribbon tab and seven text-only buttons: Add/Edit Citation, Add/Edit Bibliography, Add Note, Add Annotation, Document Preferences, Refresh, and Unlink Citations.
- Bilingual English/Simplified Chinese runtime prompts for missing documents, missing paths, Zotero not found, and Shell launch failures.
- Zotero executable discovery: standard Program Files paths via WPS `FileSystem` (no native loading, no permission prompt), then lazy `ffi` fallback for `ZOTWISP_ZOTERO_PATH`, environment variables, App Paths, and Zotero installer registry keys.
- Deterministic OOXML/JSA `.dotm` build from readable sources: esbuild bundling into ES5, lazy-loader wrapper respecting the WPS top-level-function-only template rule, static CustomUI generator, `JDEData.bin` generator, and fixed-timestamp ZIP writer.
- Independent artifact verifier covering ZIP/XML structure, Content-Types, relationships, CustomUI contract, ES5 parse, top-level rule, security policy, and version metadata.
- PowerShell installer with SHA-256 verification, conflict detection for Microsoft Word `Zotero.dotm` and legacy `jsaddons`, optional Word template backup, stale lock cleanup, and dry-run support; matching uninstaller.
- Bilingual governance and user documentation (README, contributing, security, support, architecture, development, testing, release, troubleshooting, ADRs, GitHub settings) and a manual E2E checklist.
- GitHub Actions CI, release (tag-driven assets, SBOM, checksums, build provenance), CodeQL, and dependency review workflows; issue forms, PR template, rulesets, and Dependabot configuration.
- Node unit, contract, artifact, VM-sandbox, and Pester test suites with coverage thresholds and privacy/security policy checks.

### Security

- Runtime performs no network requests; only local `Shell(zotero.exe ..., 1)` launches are allowed.
- Release zip, SBOM, checksums, and GitHub build provenance attestations; no Authenticode signing in v0.1.

### Known limitations

- v0.1.0 environment verification on WPS Office 12.1.0.30321 (32-bit, Chinese Personal, no VBA) + Zotero 11.0 + 64-bit Windows 11 covered the release-zip installer, startup template loading, the Zotero tab with seven buttons, and launching Zotero's official Document Preferences dialog from a real ribbon click. Full library-dependent citation/bibliography flows depend on Zotero's official WinWord agent and remain in the manual E2E checklist; see `tests/e2e/RESULTS-v0.1.0.md`.
- WPS 64-bit, English WPS, Windows 10, endnotes, complex revision histories, and large documents are untested.
- Ribbon buttons are text-only in v0.1; no icons yet.
- `Add Note` and `Add Annotation` require matching Zotero notes/annotations and are verified only when such synthetic data is present.
- Unsaved documents pass only the document name, matching Zotero's official VBA behavior; behavior depends on Zotero.
- Unlink Citations occasionally needed a second attempt in testing because of timing.
- A WPS crash or forced kill while the template is loaded can add it to the WPS crash-guard registry list; troubleshooting documents how to clear the value.
