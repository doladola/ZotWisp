// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { ZotWispOnAction, rxIRibbonUI_onLoad } from "../../src/macro/entry.js";

const ZOTERO_EXE = "C:\\Program Files\\Zotero\\zotero.exe";

/** @type {Record<string, PropertyDescriptor | undefined>} */
const savedGlobals = {};
const globalNames = ["Application", "FileSystem", "Shell", "alert", "ffi", "FFI"];

function setGlobal(name, value) {
  if (!(name in savedGlobals)) {
    savedGlobals[name] = Object.getOwnPropertyDescriptor(globalThis, name);
  }
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    value,
  });
}

afterEach(() => {
  for (const name of globalNames) {
    if (!(name in savedGlobals)) {
      continue;
    }
    const descriptor = savedGlobals[name];
    if (descriptor) {
      Object.defineProperty(globalThis, name, descriptor);
    } else {
      delete globalThis[name];
    }
    delete savedGlobals[name];
  }
});

describe("macro entry callbacks", () => {
  it("exports the exact callback names used by CustomUI", () => {
    assert.equal(typeof ZotWispOnAction, "function");
    assert.equal(typeof rxIRibbonUI_onLoad, "function");
    assert.equal(ZotWispOnAction.length, 1);
    assert.equal(rxIRibbonUI_onLoad.length, 1);
    assert.equal(rxIRibbonUI_onLoad({}), undefined);
  });

  it("connects global WPS objects end-to-end through controller and host", () => {
    const calls = { shells: [], alerts: [] };
    setGlobal("Application", {
      ActiveDocument: { Path: "D:\\My Research\\论文", Name: "初稿 (2026).docx" },
    });
    setGlobal("FileSystem", {
      stat: (filePath) => ({ isFile: () => filePath === ZOTERO_EXE }),
    });
    setGlobal("Shell", (commandLine, style) => {
      calls.shells.push({ commandLine, style });
      return 1234;
    });
    setGlobal("alert", (message) => calls.alerts.push(message));

    const result = ZotWispOnAction({ id: "ZotWispAddEditCitation" });
    assert.equal(result.ok, true);
    assert.equal(result.reason, "launched");
    assert.equal(
      result.commandLine,
      `"${ZOTERO_EXE}" -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand addEditCitation -ZoteroIntegrationDocument "D:\\My Research\\论文\\初稿 (2026).docx" -ZoteroIntegrationTemplateVersion 1`,
    );
    assert.deepEqual(calls.shells, [{ commandLine: result.commandLine, style: 1 }]);
    assert.deepEqual(calls.alerts, []);
  });

  it("reports missing Zotero through the global alert function", () => {
    const calls = { shells: [], alerts: [] };
    setGlobal("Application", { ActiveDocument: { Path: "D:\\Docs", Name: "file.docx" } });
    setGlobal("FileSystem", { stat: () => ({ isFile: () => false }) });
    setGlobal("Shell", (commandLine) => calls.shells.push(commandLine));
    setGlobal("alert", (message) => calls.alerts.push(message));

    const result = ZotWispOnAction({ id: "ZotWispRefresh" });
    assert.equal(result.ok, false);
    assert.equal(result.reason, "zotero-not-found");
    assert.deepEqual(calls.shells, []);
    assert.equal(calls.alerts.length, 1);
    assert.match(calls.alerts[0], /Zotero was not found/);
    assert.match(calls.alerts[0], /未找到 Zotero/);
  });
});
