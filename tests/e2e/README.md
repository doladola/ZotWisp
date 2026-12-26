# End-to-End Testing

[简体中文](README.zh-CN.md)

Real WPS Writer and Zotero cannot run on GitHub-hosted runners, so end-to-end verification is a structured manual process.

- Use [CHECKLIST.md](CHECKLIST.md) for every release candidate and for any pull request that changes the macro runtime, ribbon, build artifact, or installer (label `status/e2e-required`).
- Run on a clean test profile with synthetic Zotero items only, for example `Example Author (2024)`.
- Never paste personal names, usernames, machine names, real document paths, Zotero profile names, or real library data into the checklist, PR comments, or screenshots. Redact paths and usernames in screenshots.
- Record the candidate `ZotWisp.dotm` SHA-256 and the tested WPS/Zotero/Windows versions at the top of the checklist. Release notes should state which sections passed and any conditional sections that were not tested.
- The v0.1.0 run is archived in [RESULTS-v0.1.0.md](RESULTS-v0.1.0.md) with all local information removed.
- Future automation (a self-hosted Windows runner with UI automation) is a post-1.0 candidate and is not part of v0.1 CI.
