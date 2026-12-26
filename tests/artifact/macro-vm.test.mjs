// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { before, describe, it } from "node:test";
import { buildDotm } from "../../scripts/lib/build-dotm.mjs";
import { buildIntegrationCommandLine } from "../../src/macro/command.js";
import { MESSAGES } from "../../src/macro/messages.js";
import { BUTTONS } from "../../src/shared/protocol.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ZOTERO_EXE = "C:\\Program Files\\Zotero\\zotero.exe";
const DOCUMENT_PATH = "D:\\My Research\\论文\\初稿 (2026).docx";

let macroSource = "";

before(async () => {
  const result = await buildDotm({ rootDir });
  macroSource = result.macroSource;
});

/**
 * @param {{ hasZotero?: boolean, document?: any, shellThrows?: string }} [options]
 */
function createSandbox(options = {}) {
  const calls = { shells: [], alerts: [] };
  const context = {
    Application: {
      ActiveDocument:
        "document" in options
          ? options.document
          : { Path: "D:\\My Research\\论文", Name: "初稿 (2026).docx" },
    },
    FileSystem: {
      stat: (filePath) => ({
        isFile: () => options.hasZotero !== false && filePath === ZOTERO_EXE,
      }),
    },
    Shell: (commandLine, style) => {
      if (options.shellThrows) {
        throw new Error(options.shellThrows);
      }
      calls.shells.push({ commandLine, style });
      return 4242;
    },
    alert: (message) => calls.alerts.push(message),
  };
  vm.createContext(context);
  new vm.Script(macroSource, { filename: "ZotWisp.macro.js" }).runInContext(context);
  return { context, calls };
}

describe("built macro in a WPS-like VM sandbox", () => {
  it("loads lazily and dispatches all seven buttons with exact Shell arguments", () => {
    const { context, calls } = createSandbox();
    assert.equal(typeof context.ZotWispOnAction, "function");
    assert.equal(typeof context.rxIRibbonUI_onLoad, "function");
    assert.equal(context.__zotwispLoad.runtime, undefined);
    assert.equal(context.rxIRibbonUI_onLoad({}), undefined);

    for (const button of BUTTONS) {
      const result = context.ZotWispOnAction({ id: button.id });
      const expectedLine = buildIntegrationCommandLine({
        zoteroExe: ZOTERO_EXE,
        command: button.command,
        documentPath: DOCUMENT_PATH,
      });
      assert.equal(result.ok, true);
      assert.equal(result.reason, "launched");
      assert.equal(result.command, button.command);
      assert.equal(result.commandLine, expectedLine);
    }
    assert.equal(calls.shells.length, 7);
    assert.deepEqual(
      calls.shells.map((call) => call.style),
      [1, 1, 1, 1, 1, 1, 1],
    );
    assert.deepEqual(calls.alerts, []);
    assert.equal(typeof context.__zotwispLoad.runtime, "object");
    assert.equal(context.__zotwispLoad.runtime.ZotWispOnAction !== undefined, true);
  });

  it("handles a callable ribbon control object like WPS does", () => {
    const { context, calls } = createSandbox();
    const control = () => {};
    control.id = "ZotWispRefresh";
    const result = context.ZotWispOnAction(control);
    assert.equal(result.ok, true);
    assert.equal(result.reason, "launched");
    assert.equal(result.command, "refresh");
    assert.equal(calls.shells.length, 1);
  });

  it("reuses the initialized runtime across calls and ignores unknown controls", () => {
    const { context, calls } = createSandbox();
    assert.equal(context.ZotWispOnAction({ id: "ZotWispRefresh" }).ok, true);
    const runtime = context.__zotwispLoad.runtime;
    assert.equal(context.ZotWispOnAction({ id: "unknown" }).reason, "unknown-control");
    assert.equal(context.ZotWispOnAction(null).reason, "unknown-control");
    assert.equal(context.__zotwispLoad.runtime, runtime);
    assert.equal(calls.shells.length, 1);
    assert.deepEqual(calls.alerts, []);
  });

  it("shows the bilingual no-document message when ActiveDocument is missing", () => {
    const { context, calls } = createSandbox({ document: null });
    const result = context.ZotWispOnAction({ id: "ZotWispAddEditCitation" });
    assert.equal(result.ok, false);
    assert.equal(result.reason, "no-document");
    assert.deepEqual(calls.shells, []);
    assert.deepEqual(calls.alerts, [MESSAGES.NO_DOCUMENT]);
  });

  it("falls back cleanly when Zotero is not installed and ffi is unavailable", () => {
    const { context, calls } = createSandbox({ hasZotero: false });
    const result = context.ZotWispOnAction({ id: "ZotWispRefresh" });
    assert.equal(result.ok, false);
    assert.equal(result.reason, "zotero-not-found");
    assert.deepEqual(calls.shells, []);
    assert.deepEqual(calls.alerts, [MESSAGES.ZOTERO_NOT_FOUND]);
  });

  it("reports Shell failures with bilingual context and the native error detail", () => {
    const { context, calls } = createSandbox({ shellThrows: "Function excute faild" });
    const result = context.ZotWispOnAction({ id: "ZotWispRefresh" });
    assert.equal(result.ok, false);
    assert.equal(result.reason, "launch-failed");
    assert.equal(calls.shells.length, 0);
    assert.equal(calls.alerts.length, 1);
    assert.ok(calls.alerts[0].startsWith(MESSAGES.LAUNCH_FAILED));
    assert.match(calls.alerts[0], /Function excute faild/);
  });

  it("passes an unsaved document name through to Zotero", () => {
    const { context, calls } = createSandbox({ document: { Path: "", Name: "文字文稿1" } });
    const result = context.ZotWispOnAction({ id: "ZotWispAddNote" });
    assert.equal(result.ok, true);
    assert.equal(
      calls.shells[0].commandLine,
      `"${ZOTERO_EXE}" -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand addNote -ZoteroIntegrationDocument "文字文稿1" -ZoteroIntegrationTemplateVersion 1`,
    );
  });
});
