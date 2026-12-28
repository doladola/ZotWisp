# Release Guide

[简体中文](zh-CN/release.md)

ZotWisp uses Semantic Versioning (`MAJOR.MINOR.PATCH`, optional `-prerelease`). Releases are prepared through a release pull request and published by pushing an annotated tag. No PAT or third-party release bot is required.

## Versioning

- **MAJOR**: incompatible runtime, installer, or protocol changes.
- **MINOR**: new user-visible capability (for example icons, new actions) in a backward-compatible way.
- **PATCH**: fixes, documentation/tooling updates that affect the shipped template, security fixes.
- Pre-releases use `X.Y.Z-rc.N`; the tag contains `-`, so the release workflow marks the GitHub Release as a pre-release.

## Release checklist

1. Confirm the milestone and all linked issues are complete; `main` is green.
2. Open a release issue using the `Release checklist` issue form (`type/release`, `area/release`).
3. Create the release branch from `main`:

   ```powershell
   git switch -c release/v0.1.0
   ```

4. Add the `## [0.1.0] - YYYY-MM-DD` section to `CHANGELOG.md` (Keep a Changelog format: Added, Changed, Fixed, Security, Known Limitations). Keep bilingual user-facing docs in sync.
5. Bump versions and verify the changelog heading in one step:

   ```powershell
   npm run release:prepare -- 0.1.0
   ```

   This updates `package.json` and `package-lock.json` and refuses to run if `CHANGELOG.md` lacks `## [0.1.0]`.

6. Run locally:

   ```powershell
   npm run ci
   Invoke-Pester -Path tests\pester -Output Detailed -CI
   ```

7. Commit `chore(release): v0.1.0` on the release branch and open a pull request titled `chore(release): v0.1.0`. CI builds the candidate artifact and uploads it (`zotwisp-dist-<sha>`); the release PR is the review and E2E boundary.
8. Download the candidate artifact from that PR's CI run. Record its SHA-256 and execute `tests/e2e/CHECKLIST.md` on real WPS Writer + Zotero using synthetic documents/data. Attach a redacted summary to the PR; any runtime/ribbon/installer change must have its own E2E evidence.
9. Merge the release PR (squash). Then create and push the annotated tag from `main`:

   ```powershell
   git switch main
   git pull --ff-only
   git tag -a v0.1.0 -m "ZotWisp v0.1.0"
   git push origin v0.1.0
   ```

10. `.github/workflows/release.yml` runs on the `v*` tag push:
    - verifies `v<tag>` equals `package.json` version;
    - reruns the complete `npm run ci` gate;
    - recomputes `dist/release/` assets (deterministic `ZotWisp.dotm`, release zip, CycloneDX SBOM, `SHA256SUMS.txt`);
    - attests build provenance for `ZotWisp.dotm` and the zip with `actions/attest-build-provenance`;
    - creates the GitHub Release with auto-generated notes from `.github/release.yml` categories and uploads the assets (re-runs upload with `--clobber`).
11. Verify the published release: download assets, check `Get-FileHash` against `SHA256SUMS.txt`, compare `ZotWisp.dotm` hash with the release-PR candidate, and optionally run:

    ```powershell
    gh attestation verify ZotWisp.dotm --repo <owner>/<repo>
    ```

12. Close the release issue/milestone and announce the release.

## Release assets

| Asset                        | Contents / purpose                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ZotWisp.dotm`               | Installable template (12-part OOXML package).                                                                                                          |
| `ZotWisp-<version>.zip`      | `ZotWisp.dotm`, `install.ps1`, `uninstall.ps1`, `README.md`, `README.zh-CN.md`, `LICENSE`, inner `SHA256SUMS.txt`. Deterministic for identical inputs. |
| `ZotWisp-<version>.cdx.json` | CycloneDX 1.5 SBOM from `npm sbom --sbom-format=cyclonedx`. Contains a timestamp/UUID and is generated fresh per release.                              |
| `SHA256SUMS.txt`             | Outer checksums for the three assets above.                                                                                                            |

`install.ps1` in the release zip automatically finds `SHA256SUMS.txt` beside itself and verifies `ZotWisp.dotm` before copying.

## Reproducibility

- `ZotWisp.dotm` is byte-for-byte reproducible for the same commit, Node/zlib toolchain, and package version; artifact tests build twice and compare bytes.
- `ZotWisp-<version>.zip` is deterministic for identical bundled files (fixed DOS timestamps, sorted entries, fixed compression level).
- The SBOM is intentionally not deterministic because it carries a creation timestamp and document serial number.
- Verify the release artifact hash matches the candidate tested in the release PR before publishing approval.

## What if the release workflow fails?

- Fix the cause on a new branch/PR; do not rewrite a published tag. Delete the draft/incomplete GitHub Release and tag only if it was never announced, then re-tag the fixed commit with an incremented version (for example `v0.1.1`) or recreate the same tag only when the old one is still unpublished.
- For a bad published release, publish a patch release and mark the old GitHub Release as such in its notes; never silently move tags (the `Protect version tags` ruleset forbids updates/deletions).

## Local rehearsal

To rehearse a release locally, run the same steps without pushing: `npm run ci`, Pester, E2E checklist, build/package, annotated tag `vX.Y.Z` (do not push), and archive `dist/release/` checksums. Pushing the tag later triggers the same workflow without changes.
