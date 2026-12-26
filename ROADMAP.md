# ZotWisp Roadmap

[简体中文](ROADMAP.zh-CN.md)

ZotWisp is a small, security-first, Windows-only WPS Writer integration for Zotero.
The roadmap doubles as the local issue ledger: every work package is written so it can be copied into a GitHub issue once a remote is available.

## Product boundaries

- One JSA macro template (`ZotWisp.dotm`) with a static CustomUI ribbon: seven Zotero actions, no icons in the first release.
- All document and citation work is delegated to Zotero's official `WinWord` integration agent.
- No network requests, telemetry, auto-update, online login, donation, AI, or non-citation features inside the plugin.
- No VBA and no `jsaddons` WebView add-in.
- English UI labels, bilingual English/Simplified Chinese runtime messages.

## Work packages

### WP-1 — Repository baseline and governance (M0)

- [x] Local Git repository with `main` branch and GPL-3.0-or-later license
- [x] Issue forms, pull request template, release notes categories, Dependabot configuration
- [x] Branch and tag ruleset definitions
- [x] Bilingual governance documents (contributing, security, support, code of conduct, roadmap)

### WP-2 — Macro runtime and host simulation (M1)

- [ ] JSA capability spike: `ffi` file/registry/env probes and synthetic OOXML template loading in real WPS
- [ ] Shared protocol module: seven commands, control IDs, callback names, template version `1`
- [ ] Windows argument quoting and document path resolution aligned with the official VBA behavior
- [ ] Zotero locator: environment override, App Paths and Zotero install registry keys, standard paths
- [ ] Controller with injected host, bilingual messages, structured results, and exhaustive error handling
- [ ] JSA host adapter for `Application`, `Shell`, `alert`, and `ffi`
- [ ] Unit, contract, and VM-based host simulation tests with coverage thresholds

### WP-3 — Deterministic `.dotm` build and artifact verification (M2)

- [ ] OOXML template sources authored as readable text (no binary base template)
- [ ] ES5 macro bundling with esbuild, top-level global callback wrappers, and ES5 re-parsing
- [ ] CustomUI generator and `JDEData.bin` generator
- [ ] Deterministic ZIP writer with fixed timestamps and CRC verification
- [ ] Independent artifact verifier: structure, XML, relationships, Content-Types, bans, and reproducibility
- [ ] Artifact tests including double-build hash equality

### WP-4 — Installer, automation, and documentation (M3)

- [ ] PowerShell installer and uninstaller with conflict detection and checksum verification
- [ ] Pester suites (PowerShell 5.1 and 7) and PSScriptAnalyzer configuration
- [ ] GitHub Actions: `ci.yml`, `release.yml`, `codeql.yml`, `dependency-review.yml`
- [ ] Bilingual README, architecture, development, testing, release, and troubleshooting documentation
- [ ] Architecture Decision Records (ADRs)
- [ ] Release packaging script: zip, checksums, SBOM, provenance

### WP-5 — Real-environment verification and `v0.1.0` release (M4)

- [ ] Execute the real WPS Writer + Zotero manual E2E checklist on the candidate artifact
- [ ] Confirm startup loading, ribbon tab with seven buttons, and no macro prompt on default settings
- [ ] Confirm citation, bibliography, document preferences, style change, refresh, and unlink flows
- [ ] Confirm boundary scenarios: footnote citation, Track Changes, multiple documents, save/reopen
- [ ] Release pull request, changelog, annotated tag `v0.1.0`, and local release verification

## Backlog (post-1.0 candidates)

- Original local PNG icons for ribbon buttons after confirming WPS 12.1 renders them reliably
- Optional self-hosted GitHub Actions runner for UI-automation smoke tests
- Additional UI language packs if WPS exposes a reliable language signal

## Non-goals

AI shortcuts, online update/login, donation links, style stores, telemetry, HTTP integration protocol,
Python/Node proxies, VBA, WPS `jsaddons`, and automatic modification of Zotero preferences.
