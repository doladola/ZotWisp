# GitHub repository settings

[简体中文](zh-CN/github-settings.md)

This checklist keeps the hosted repository consistent with the workflows and rulesets committed in `.github/`. Apply it when a remote repository is created; the local workflow mirrors these gates.

## Repository basics

- Default branch: `main`; squash merge only; automatically delete head branches; allow auto-merge (optional).
- Disable unused features: Wiki, Projects unless needed; enable Issues and private vulnerability reporting.
- Repository description: `A minimal, offline, open-source Windows integration that brings Zotero citations to WPS Writer through one JSA macro template.`
- Topics: `zotero`, `wps`, `wps-office`, `jsa`, `citation`, `word-processor`, `windows`, `zotero-plugin`.

## Branch and tag protection

1. Create labels from `CONTRIBUTING.md` (`type/*`, `area/*`, `priority/*`, `status/*`, `dependencies`, `skip-changelog`).
2. Import or recreate the rulesets in `.github/rulesets/main.json` and `.github/rulesets/tags.json`. The JSON files use the GitHub Rulesets API payload shape; recreate the same rules in **Settings → Rules → Rulesets** if the import dialog asks for an exported format.
3. Required status checks on `main`: `verify`, `installer`, `dependency-review`, `CodeQL`. Enable “Require branches to be up to date before merging”, linear history, conversation resolution, and squash-only merging.
4. Protect tags matching `refs/tags/v*` from deletion and updates.
5. Review model: the committed ruleset sets `required_approving_review_count` to `0` so a solo maintainer can merge pull requests once every required check passes. If more maintainers join, raise it to `1` here and in `.github/rulesets/main.json` in the same pull request. Never bypass required status checks.

## Actions and supply chain

- **Settings → Actions → General**: allow GitHub-authored actions and verified Marketplace actions only; require actions to be pinned to a full-length commit SHA; default `GITHUB_TOKEN` permissions = read-only; disallow pull request approval by Actions.
- Workflows pin third-party actions to full commit SHAs. Dependabot updates pins weekly.
- Enable **Dependency graph** before `dependency-review`: it is not enabled by default on public repositories. Enabling Dependabot alerts with `gh api -X PUT repos/{owner}/{repo}/vulnerability-alerts` also enables the dependency graph; verify with `gh api repos/{owner}/{repo}/dependency-graph/sbom`.
- Enable **Dependabot alerts**, **Dependabot security updates** (`gh api -X PUT repos/{owner}/{repo}/automated-security-fixes`), **Code scanning** (CodeQL), **Secret scanning**, and **Push protection**.
- Enable **Private vulnerability reporting** under Security (`gh api -X PUT repos/{owner}/{repo}/private-vulnerability-reporting`).
- Recommended: add a `release` environment with required reviewers for release workflow approval (optional; tag pushes are already maintainer-only).

## Release workflow prerequisites

- The release workflow triggers on tags matching `v*`. The tag must equal `v<package.json version>`.
- Release assets: `ZotWisp.dotm`, `ZotWisp-<version>.zip`, `ZotWisp-<version>.cdx.json`, `SHA256SUMS.txt`, with build provenance attestations for the `.dotm` and zip.
- Generate release notes from `.github/release.yml` categories (`gh release create --generate-notes`).

## Verification commands

```powershell
# After installing and authenticating GitHub CLI as a repository admin:
# Label example (create every label listed in CONTRIBUTING.md):
gh label create type/bug --color d73a4a --description "Defect"
gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/main.json
gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/tags.json
gh api -X PUT repos/{owner}/{repo}/vulnerability-alerts
gh api -X PUT repos/{owner}/{repo}/automated-security-fixes
gh api -X PUT repos/{owner}/{repo}/private-vulnerability-reporting
```

Adjust the ruleset payloads with the repository's ruleset API if fields evolve. Document changes in the release PR.
