# Security Policy

[简体中文](SECURITY.zh-CN.md)

## Supported versions

| Version              | Supported |
| -------------------- | --------- |
| 0.1.x                | Yes       |
| Earlier pre-releases | No        |

## Reporting a vulnerability

Do **not** open a public issue for a vulnerability.

- Once the repository is hosted on GitHub, use **Security → Report a vulnerability** (GitHub Private Vulnerability Reporting) so the report stays private between you and the maintainers.
- During the local-only phase, contact the maintainers privately through the same channel used to obtain this repository.

Please include the affected version or commit, WPS and Zotero versions, a minimal reproduction using synthetic data, impact, and any suggested mitigation. Never attach real library data, credentials, or personal paths.

Maintainers aim to acknowledge reports within 5 working days and to coordinate disclosure after a fix is available. This is a volunteer project; no bounty is offered.

## Security model

ZotWisp is designed to be boring and local:

- **No network**: the runtime performs no HTTP/DNS/WebSocket traffic and contains no telemetry, auto-update, or online login. Its only external action is launching the local `zotero.exe` with the documented official WinWord integration arguments.
- **No document processing**: the macro only reads `ActiveDocument.Path` and `ActiveDocument.Name` and passes them as command-line arguments. Zotero's official `libzoteroWinWordIntegration.dll` performs all document access through COM.
- **No embedded VBA**: the artifact contains no `vbaProject.bin`.
- **Strict command construction**: only the seven fixed commands are accepted; the executable path and document path are passed as quoted Windows arguments with a whitelist of flags.
- **Least privilege installation**: installation copies one `.dotm` file into the user's `%APPDATA%\kingsoft\wps\startup` directory. It needs no administrator rights, does not modify the registry, and does not modify Zotero preferences automatically.
- **Readable macro code**: the macro is bundled without minification or obfuscation; `eval`, `new Function`, dynamic imports, and network APIs are forbidden and verified by tests.

## Known risks and boundaries

- WPS's startup folder is an auto-execution trust location. Anyone who can write to `%APPDATA%\kingsoft\wps\startup` can influence templates loaded by WPS. Install only templates from trusted sources, verify SHA-256 checksums, and prefer release assets with build provenance.
- The plugin trusts the Zotero executable it locates through the documented search order. A local attacker who can write to those locations already controls the user account.
- Zotero's official integration agent is outside this project's threat model; report vulnerabilities in Zotero to the Zotero project.
- WPS, Zotero, and Windows are third-party software; their vulnerabilities are out of scope.
- The release artifacts are not code-signed with an Authenticode certificate. Verify checksums and the GitHub attestation attached to each release.

## Supply-chain controls

- Minimal development-only dependencies pinned in `package-lock.json`.
- GitHub Actions pinned to full commit SHAs with read-only default permissions.
- Dependabot, dependency review, CodeQL, secret scanning, and release build provenance.
- Deterministic builds: rebuilding the same commit with the same toolchain produces the same `.dotm` SHA-256.
