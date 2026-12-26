# ADR 0001: Delegate all citation work to Zotero's official WinWord agent

- Status: Accepted
- Date: 2026-12-26

## Context

WPS Office registers itself as a Word-compatible COM automation server (`Word.Application` / `KWPS.Application`). Zotero ships `libzoteroWinWordIntegration.dll`, the official OLE/COM agent used by the Zotero Word plugin. The agent accepts a command line of the form:

```text
zotero.exe -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand <cmd>
  -ZoteroIntegrationDocument "<path>" -ZoteroIntegrationTemplateVersion 1
```

Implementing CSL rendering, citation dialogs, field formats, refresh, and unlink inside WPS would duplicate a large, moving Zotero surface and risk corrupting documents. Using VBA is impossible on WPS Personal builds without the VBA runtime, and `jsaddons` WebView add-ins require a separate publishing/loading model and often bundle network features.

## Decision

The plugin is a single JSA macro template with a static CustomUI ribbon. Its runtime only:

1. maps a button id to one of seven official commands;
2. reads `ActiveDocument.Path` and `ActiveDocument.Name`;
3. locates `zotero.exe` locally;
4. builds the fixed quoted command line;
5. calls `Shell(commandLine, 1)`.

Everything else is executed by Zotero's official agent through COM. No VBA, `jsaddons`, HTTP integration, Python/Node proxy, network access, telemetry, or non-citation features are included.

## Consequences

- Zotero updates that keep the WinWord protocol (`-ZoteroIntegrationTemplateVersion 1`) continue to work; icons, dialogs, and CSL styles remain Zotero's responsibility.
- Zotero must be installed and running before a button is clicked.
- The plugin only manipulates strings and launches a local executable; its attack surface stays small and auditable.
- Official Zotero dialogs and messages ("Replace this Zotero field?", "Insert a citation first") are part of the user experience and are not WPS bugs.
- Zotero's `httpServer.localAPI.enabled` preference is untouched and unnecessary.
