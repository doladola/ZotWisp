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

### WP-5 — Real-environment verification and `v0.1.0` release (M4)

- [x] Execute real WPS + Zotero verification for the plugin-specific path: release-zip install with checksum, startup loading, `Zotero` tab with seven buttons, no macro prompt, and Document Preferences dialog launch from a real ribbon click
- [x] Confirm boundary quoting with a document path containing spaces, Chinese characters, and parentheses (dialog opened)
- [x] Fix the callable-control defect found in real WPS and add regression tests
- [ ] Follow-up manual checklist with synthetic Zotero library items: full citation/bibliography/style/refresh/unlink/footnote/Track Changes/multi-document/save-reopen flows (see `tests/e2e/RESULTS-v0.1.0.md`)
- [x] Release branch, changelog, annotated tag `v0.1.0`, local release verification, and environment record

## Backlog (post-1.0 candidates)

- Original local PNG icons for ribbon buttons after confirming WPS 12.1 renders them reliably
- Optional self-hosted GitHub Actions runner for UI-automation smoke tests
- Additional UI language packs if WPS exposes a reliable language signal

## Non-goals

AI shortcuts, online update/login, donation links, style stores, telemetry, HTTP integration protocol,
Python/Node proxies, VBA, WPS `jsaddons`, and automatic modification of Zotero preferences.
