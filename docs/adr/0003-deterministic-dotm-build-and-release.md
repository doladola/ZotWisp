# ADR 0003: Deterministic `.dotm` build and release pipeline

- Status: Accepted
- Date: 2026-12-26

## Context

A plugin that runs automatically from WPS's startup directory needs a reproducible, auditable build. Checking in an opaque third-party `.dotm` base or hand-assembling ZIPs makes changes hard to review and can hide binary payloads. Release assets also need integrity metadata without relying on code signing certificates.

## Decision

- OOXML template parts live as readable text under `src/template/`. No binary base template is checked in.
- `src/ribbon/ribbon.config.mjs` drives CustomUI generation. Ribbon config is validated against `src/shared/protocol.js` (exact seven buttons, ids, order, callbacks).
- `word/JDEData.bin` is generated from the bundled macro source with XML escaping and verified WPS project metadata (`<name>Project</name>`, `main` module, `property` element).
- A small in-repo ZIP writer (`scripts/lib/zip.mjs`) produces fixed 1980-01-01 DOS timestamps, UTF-8 entry names, no extra fields, sorted deterministic entry order, and fixed deflate settings. It is tested against an independent reader (`fflate`).
- `scripts/lib/verify-dotm.mjs` independently checks:
  - ZIP local header signature and entry allowlist (12 parts only, no `vbaProject.bin`, no traversal);
  - strict XML well-formedness, Content-Types and Override integrity, relationship targets (no external/incomplete/escaping/duplicate relationships);
  - required package/document relationships including `jdeExtension`;
  - CustomUI namespace, single tab, seven buttons in protocol order, callback names, forbidden dynamic/image attributes;
  - JDEData project shape, codetext round-trip, ES5 parse, top-level-function-only rule, security policy, and version banner.
- `scripts/build.mjs` self-verifies before writing `dist/ZotWisp.dotm`.
- `scripts/package-release.mjs` creates:
  - `ZotWisp.dotm` (deterministic);
  - `ZotWisp-<version>.zip` containing the template, installers, bilingual README, LICENSE, and inner checksums (deterministic for identical inputs);
  - `ZotWisp-<version>.cdx.json` from `npm sbom --sbom-format=cyclonedx` (fresh timestamp/UUID);
  - outer `SHA256SUMS.txt`.
- Release flow: a release PR produces a candidate artifact and runs E2E; merging and pushing an annotated `vX.Y.Z` tag triggers `.github/workflows/release.yml`, which re-runs all gates, attests provenance with `actions/attest-build-provenance`, and creates the GitHub Release with generated notes.

## Consequences

- `ZotWisp.dotm` hashes are stable across rebuilds with the same commit, Node/zlib version, and package version; artifact tests assert byte equality for two builds.
- Any new package part must be added deliberately to the template, Content-Types/relationships, and verifier allowlist.
- Release artifacts are not Authenticode-signed; users verify `SHA256SUMS.txt` and GitHub build provenance. Code signing can be added later without changing the build inputs.
- The SBOM is not byte-reproducible by design; release checksum comparisons cover the `.dotm`/zip while the SBOM hash is recorded only in the outer checksum file.
