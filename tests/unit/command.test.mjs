// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COMMAND_LIST } from "../../src/shared/protocol.js";
import { buildIntegrationCommandLine } from "../../src/macro/command.js";
import { parseWindowsCommandLine } from "../helpers/argv.mjs";

const ZOTERO_EXE = "C:\\Program Files\\Zotero\\zotero.exe";
const DOCUMENT_PATH = "D:\\My Research\\论文\\初稿 (2026).docx";

describe("buildIntegrationCommandLine", () => {
  it("builds the verified argument sequence for every command", () => {
    for (const command of COMMAND_LIST) {
      const commandLine = buildIntegrationCommandLine({
        zoteroExe: ZOTERO_EXE,
        command,
        documentPath: DOCUMENT_PATH,
      });
      assert.equal(
        commandLine,
        `"${ZOTERO_EXE}" -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand ${command} -ZoteroIntegrationDocument "${DOCUMENT_PATH}" -ZoteroIntegrationTemplateVersion 1`,
      );
      assert.deepEqual(parseWindowsCommandLine(commandLine), [
        ZOTERO_EXE,
        "-silent",
        "-ZoteroIntegrationAgent",
        "WinWord",
        "-ZoteroIntegrationCommand",
        command,
        "-ZoteroIntegrationDocument",
        DOCUMENT_PATH,
        "-ZoteroIntegrationTemplateVersion",
        "1",
      ]);
    }
  });

  it("always quotes the executable and document path, even without spaces", () => {
    const commandLine = buildIntegrationCommandLine({
      zoteroExe: "C:\\Zotero\\zotero.exe",
      command: "refresh",
      documentPath: "C:\\doc.docx",
    });
    assert.equal(
      commandLine,
      '"C:\\Zotero\\zotero.exe" -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand refresh -ZoteroIntegrationDocument "C:\\doc.docx" -ZoteroIntegrationTemplateVersion 1',
    );
  });

  it("trims surrounding whitespace from the executable path but preserves document path", () => {
    const commandLine = buildIntegrationCommandLine({
      zoteroExe: "  C:\\Program Files\\Zotero\\zotero.exe  ",
      command: "addNote",
      documentPath: "D:\\Docs\\file name.docx",
    });
    assert.equal(
      commandLine,
      '"C:\\Program Files\\Zotero\\zotero.exe" -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand addNote -ZoteroIntegrationDocument "D:\\Docs\\file name.docx" -ZoteroIntegrationTemplateVersion 1',
    );
  });

  it("supports unsaved-document names and trailing-backslash paths safely", () => {
    const unsaved = buildIntegrationCommandLine({
      zoteroExe: ZOTERO_EXE,
      command: "addEditCitation",
      documentPath: "文字文稿1",
    });
    assert.match(unsaved, / -ZoteroIntegrationDocument "文字文稿1" /);
    const trailing = buildIntegrationCommandLine({
      zoteroExe: ZOTERO_EXE,
      command: "refresh",
      documentPath: "D:\\Docs\\",
    });
    assert.deepEqual(parseWindowsCommandLine(trailing).slice(6, 8), [
      "-ZoteroIntegrationDocument",
      "D:\\Docs\\",
    ]);
  });

  it("rejects missing or invalid options", () => {
    assert.throws(() => buildIntegrationCommandLine(undefined), TypeError);
    assert.throws(() => buildIntegrationCommandLine(null), TypeError);
    assert.throws(() => buildIntegrationCommandLine("refresh"), TypeError);
    assert.throws(
      () => buildIntegrationCommandLine({ command: "refresh", documentPath: "C:\\a.docx" }),
      TypeError,
    );
    assert.throws(
      () =>
        buildIntegrationCommandLine({
          zoteroExe: "   ",
          command: "refresh",
          documentPath: "C:\\a.docx",
        }),
      TypeError,
    );
    assert.throws(
      () =>
        buildIntegrationCommandLine({
          zoteroExe: 42,
          command: "refresh",
          documentPath: "C:\\a.docx",
        }),
      TypeError,
    );
  });

  it("rejects commands outside the whitelist", () => {
    for (const command of [
      "",
      "save",
      "REFRESH",
      "refresh ",
      "__proto__",
      "toString",
      undefined,
      null,
      1,
    ]) {
      assert.throws(
        () =>
          buildIntegrationCommandLine({
            zoteroExe: ZOTERO_EXE,
            command,
            documentPath: DOCUMENT_PATH,
          }),
        RangeError,
      );
    }
  });

  it("rejects missing or empty document paths", () => {
    for (const documentPath of [undefined, null, "", 42, {}]) {
      assert.throws(
        () =>
          buildIntegrationCommandLine({
            zoteroExe: ZOTERO_EXE,
            command: "refresh",
            documentPath,
          }),
        TypeError,
      );
    }
  });
});
