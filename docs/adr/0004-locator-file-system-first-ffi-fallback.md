# ADR 0004: FileSystem-first Zotero locator with lazy ffi fallback

- Status: Accepted
- Date: 2026-12-26

## Context

Zotero is normally installed at `C:\Program Files\Zotero\zotero.exe` (or the x86 equivalent). WPS JSA exposes a built-in `FileSystem` object (`stat`, `isFile`, `existsSync`) that can verify paths without loading native libraries. Reading environment variables or the Windows registry from JSA requires the `ffi` bridge (`ffi.LoadLibrary`). On first use, WPS shows a security prompt asking whether to allow loading `kernel32.dll` / `advapi32.dll`. Triggering that prompt on every default installation would be needless friction and would surprise users.

## Decision

Discovery is layered:

1. Check the two standard installation paths using only `FileSystem.stat(path).isFile()`. If a standard path exists, `ffi` is never touched and no WPS prompt appears.
2. Only when neither standard path exists:
   - read `ZOTWISP_ZOTERO_PATH` and `%ProgramFiles%`, `%ProgramFiles(x86)%`, `%LOCALAPPDATA%` candidates via `GetEnvironmentVariableW`;
   - read App Paths (`SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\zotero.exe`) from HKCU/HKLM across default/64-bit/32-bit registry views;
   - read Zotero installer keys (`SOFTWARE\Zotero\Zotero\CurrentVersion` → `Main\PathToExe`, `Install Directory`, `SOFTWARE\Zotero\Zotero <version>\bin\PathToExe`) using `RegGetValueW` with `RRF_RT_REG_SZ` and `RRF_SUBKEY_WOW6464KEY` / `RRF_SUBKEY_WOW6432KEY`.
3. Every candidate is normalized (trimmed, surrounding quotes removed), deduplicated case-insensitively, and validated as an existing file. Probe exceptions and denied `ffi.LoadLibrary` calls return `null`; a denied load is cached for the session to avoid repeated prompts.
4. If all probes fail, the controller shows the bilingual "Zotero not found" alert. README and troubleshooting explain the custom-folder prompt and `ZOTWISP_ZOTERO_PATH`.

## Consequences

- Default installations get zero native loading and zero permission prompts; the only external action remains launching `zotero.exe`.
- Non-default installations (including 64-bit registry keys when WPS is 32-bit) are still discovered after the user allows the one-time WPS prompt.
- FFI surface is minimal: one environment function and one registry function, isolated in `src/macro/jsa-host.js`; the pure locator logic is covered by tests with fake hosts.
- If a future WPS version changes the `ffi` bridge or the prompt behavior, the default path keeps working and only the fallback needs adjustment.
