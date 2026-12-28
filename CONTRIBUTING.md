# Contributing to ZotWisp

[简体中文](CONTRIBUTING.zh-CN.md)

Thank you for helping improve ZotWisp. The project values small, auditable changes, reproducible builds, and privacy.

## Ground rules

- Read the product boundaries in [ROADMAP.md](ROADMAP.md). Network access, telemetry, auto-update, online login, VBA, `jsaddons`, and non-citation features are out of scope for the plugin.
- Never commit personal information: real names, personal email addresses, machine names, user-folder paths, Zotero profile names, real library items, or unredacted screenshots. Use `%APPDATA%`, `%ProgramFiles%`, and synthetic library entries such as `Example Author (2024)`.
- Security issues must not be reported in public issues. Follow [SECURITY.md](SECURITY.md).
- By contributing you agree that your contributions are licensed under GPL-3.0-or-later.

## Development environment

- Windows 10/11 (the runtime target is WPS Writer for Windows; build and unit tests also run in CI on `windows-latest`).
- Node.js 24 LTS (see `.nvmrc`) and npm.
- PowerShell 7 for development; installer scripts must remain compatible with Windows PowerShell 5.1.
- Real WPS Writer 12.x and Zotero 11.x (or 9.x) for manual E2E only.

```powershell
npm ci
npm run ci
```

## Local and GitHub workflow

Development happens through issues, branches, and pull requests on the hosted GitHub repository; the local workflow mirrors the same checks.

1. **Ledger item**: every change maps to a GitHub issue or a work package in `ROADMAP.md`. Write the problem, scope, acceptance criteria, and test plan before coding.
2. **Branch**: branch from an up-to-date `main` using `feat/<id>-slug`, `fix/<id>-slug`, `docs/`, `test/`, `chore/`, `ci/`, or `release/vX.Y.Z`.
3. **Commits**: use [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(macro): map refresh button to refresh command`. Keep commits reviewable and include tests with behavior changes.
4. **Verify locally**: run `npm run ci` and, for macro/ribbon/build/installer changes, complete the manual E2E checklist.
5. **Review boundary**: locally, merge with `git merge --no-ff` and a pull-request-style commit body (`Summary`, `Changes`, `Tests`, `Refs`, `Risk`). On GitHub, open a PR using the template, wait for required checks (review is optional under the solo-maintainer ruleset), and squash merge.
6. **Release**: follow [docs/release.md](docs/release.md).

## Coding standards

- Source is modern ESM JavaScript with JSDoc types checked by `tsc --checkJs` in strict mode.
- Keep macro code ES5-safe: no `class`, `async`, generators, spread, optional chaining, or other syntax that produces complex lowering. The build re-parses the final macro with Acorn at `ecmaVersion: 5`.
- Macro code must be readable, unminified, and must never use `eval`, `new Function`, network APIs, `cmd.exe`, PowerShell, or registry writes.
- Only `src/macro/jsa-host.js` touches WPS globals (`Application`, `Shell`, `alert`, `ffi`); all other runtime logic is pure and dependency-injected.
- User-visible messages live in `src/macro/messages.js` as bilingual English/Chinese strings.
- Use Prettier and ESLint defaults; run `npm run format`, `npm run lint`, `npm run typecheck`.
- Documentation changes must update English and Simplified Chinese versions together. Chinese mirrors live in `*.zh-CN.md` or `docs/zh-CN/`.

## Tests

- Test runner: Node's built-in `node:test` with coverage thresholds enforced in CI.
- Layers: unit (`tests/unit`), contract (`tests/contract`), artifact (`tests/artifact`), PowerShell (`tests/pester`), manual E2E (`tests/e2e/CHECKLIST.md`).
- A behavior change without a failing-then-passing test is incomplete. Artifact changes must keep reproducible hashes.

## Pull request checklist

Use `.github/PULL_REQUEST_TEMPLATE.md`. PR titles must follow Conventional Commits. Mark runtime, ribbon, build, or installer changes with `status/e2e-required` and include a redacted E2E record.

## Labels

`type/bug`, `type/feature`, `type/docs`, `type/chore`, `type/release`, `area/macro`, `area/build`, `area/installer`, `area/ci`, `area/docs`, `area/release`, `priority/p0`, `priority/p1`, `priority/p2`, `priority/p3`, `status/needs-triage`, `status/needs-info`, `status/blocked`, `status/e2e-required`, `dependencies`, `skip-changelog`.
