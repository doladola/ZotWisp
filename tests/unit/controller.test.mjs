// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BUTTONS } from "../../src/shared/protocol.js";
import { buildIntegrationCommandLine } from "../../src/macro/command.js";
import { createController } from "../../src/macro/controller.js";
import { MESSAGES, formatLaunchFailure } from "../../src/macro/messages.js";

const ZOTERO_EXE = "C:\\Program Files\\Zotero\\zotero.exe";

/**
 * @param {Record<string, any>} [overrides]
 */
function createHost(overrides = {}) {
  const state = {
    notifications: /** @type {string[]} */ ([]),
    launches: /** @type {string[]} */ ([]),
  };
  const host = {
    getActiveDocument: () => ({ Path: "D:\\My Research\\论文", Name: "初稿 (2026).docx" }),
    notifyUser: (message) => state.notifications.push(message),
    launch: (commandLine) => state.launches.push(commandLine),
    fileExists: (filePath) => filePath === ZOTERO_EXE,
    getEnv: () => {
      throw new Error("env probes must not run when a standard Zotero path exists");
    },
    readRegistryString: () => {
      throw new Error("registry probes must not run when a standard Zotero path exists");
    },
    ...overrides,
  };
  return { host, state };
}

describe("createController", () => {
  it("requires a host object", () => {
    assert.throws(() => createController(/** @type {any} */ (null)), TypeError);
    assert.throws(() => createController(/** @type {any} */ (undefined)), TypeError);
    assert.throws(() => createController(/** @type {any} */ ("host")), TypeError);
  });

  it("maps every ribbon button id to its Zotero command and launches Shell arguments", () => {
    for (const button of BUTTONS) {
      const { host, state } = createHost();
      const controller = createController(host);
      const result = controller.handleAction({ id: button.id });
      const expectedLine = buildIntegrationCommandLine({
        zoteroExe: ZOTERO_EXE,
        command: button.command,
        documentPath: "D:\\My Research\\论文\\初稿 (2026).docx",
      });
      assert.deepEqual(result, {
        ok: true,
        reason: "launched",
        command: button.command,
        commandLine: expectedLine,
      });
      assert.deepEqual(state.launches, [expectedLine]);
      assert.deepEqual(state.notifications, []);
    }
  });

  it("passes unsaved document names straight through to Zotero", () => {
    const { host, state } = createHost({
      getActiveDocument: () => ({ Path: "", Name: "文字文稿1" }),
    });
    const result = createController(host).handleAction({ id: "ZotWispRefresh" });
    assert.equal(result.ok, true);
    assert.equal(result.command, "refresh");
    assert.equal(
      result.commandLine,
      `"${ZOTERO_EXE}" -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand refresh -ZoteroIntegrationDocument "文字文稿1" -ZoteroIntegrationTemplateVersion 1`,
    );
    assert.deepEqual(state.notifications, []);
  });

  it("accepts callable control objects as passed by the WPS ribbon", () => {
    const callableControl = () => {};
    callableControl.id = "ZotWispAddEditCitation";
    const { host, state } = createHost();
    const result = createController(host).handleAction(callableControl);
    assert.equal(result.ok, true);
    assert.equal(result.reason, "launched");
    assert.equal(result.command, "addEditCitation");
    assert.equal(state.launches.length, 1);
    assert.deepEqual(state.notifications, []);
  });

  it("ignores unknown or malformed control objects without side effects", () => {
    const { host, state } = createHost();
    const controller = createController(host);
    for (const control of [
      null,
      undefined,
      {},
      { id: "" },
      { id: "Unknown" },
      { id: "toString" },
      { id: "__proto__" },
      { id: 42 },
      "ZotWispRefresh",
    ]) {
      assert.deepEqual(controller.handleAction(/** @type {any} */ (control)), {
        ok: false,
        reason: "unknown-control",
      });
    }
    assert.deepEqual(state.notifications, []);
    assert.deepEqual(state.launches, []);
  });

  it("reports a missing active document", () => {
    for (const getActiveDocument of [() => null, () => undefined]) {
      const { host, state } = createHost({ getActiveDocument });
      const result = createController(host).handleAction({ id: "ZotWispAddEditCitation" });
      assert.deepEqual(result, {
        ok: false,
        reason: "no-document",
        command: "addEditCitation",
      });
      assert.deepEqual(state.notifications, [MESSAGES.NO_DOCUMENT]);
      assert.deepEqual(state.launches, []);
    }
  });

  it("treats an exception while reading the active document as no document", () => {
    const { host, state } = createHost({
      getActiveDocument: () => {
        throw new Error("COM failure");
      },
    });
    const result = createController(host).handleAction({ id: "ZotWispAddNote" });
    assert.equal(result.reason, "no-document");
    assert.deepEqual(state.notifications, [MESSAGES.NO_DOCUMENT]);
    assert.deepEqual(state.launches, []);
  });

  it("reports documents without a usable path or name", () => {
    for (const documentInfo of [{}, { Path: "", Name: "" }, { Path: "D:\\Docs", Name: 7 }]) {
      const { host, state } = createHost({ getActiveDocument: () => documentInfo });
      const result = createController(host).handleAction({ id: "ZotWispAddAnnotation" });
      assert.deepEqual(result, {
        ok: false,
        reason: "no-document-path",
        command: "addAnnotation",
      });
      assert.deepEqual(state.notifications, [MESSAGES.NO_DOCUMENT_PATH]);
      assert.deepEqual(state.launches, []);
    }
  });

  it("reports when Zotero cannot be located", () => {
    const { host, state } = createHost({
      fileExists: () => false,
      getEnv: () => null,
      readRegistryString: () => null,
    });
    const result = createController(host).handleAction({ id: "ZotWispDocumentPreferences" });
    assert.deepEqual(result, {
      ok: false,
      reason: "zotero-not-found",
      command: "setDocPrefs",
    });
    assert.deepEqual(state.notifications, [MESSAGES.ZOTERO_NOT_FOUND]);
    assert.deepEqual(state.launches, []);
  });

  it("uses the locator fallback for custom Zotero installations", () => {
    const custom = "D:\\Portable\\Zotero\\zotero.exe";
    const { host, state } = createHost({
      fileExists: (filePath) => filePath === custom,
      getEnv: (name) => (name === "ZOTWISP_ZOTERO_PATH" ? custom : null),
      readRegistryString: () => null,
    });
    const result = createController(host).handleAction({ id: "ZotWispUnlinkCitations" });
    assert.equal(result.ok, true);
    assert.match(
      /** @type {string} */ (result.commandLine),
      /^"D:\\Portable\\Zotero\\zotero.exe" /,
    );
    assert.equal(state.launches.length, 1);
  });

  it("reports Shell failures with bilingual context and details", () => {
    const failure = new Error("Function excute faild");
    const { host, state } = createHost({
      launch: () => {
        throw failure;
      },
    });
    const result = createController(host).handleAction({ id: "ZotWispRefresh" });
    assert.deepEqual(result, {
      ok: false,
      reason: "launch-failed",
      command: "refresh",
    });
    assert.deepEqual(state.notifications, [formatLaunchFailure(failure)]);
    assert.deepEqual(state.launches, []);
  });

  it("reports command construction failures as launch failures", () => {
    const failure = new RangeError("bad command");
    const { host, state } = createHost();
    const controller = createController(host, {
      buildIntegrationCommandLine: () => {
        throw failure;
      },
    });
    const result = controller.handleAction({ id: "ZotWispRefresh" });
    assert.deepEqual(result, {
      ok: false,
      reason: "launch-failed",
      command: "refresh",
    });
    assert.deepEqual(state.notifications, [formatLaunchFailure(failure)]);
    assert.deepEqual(state.launches, []);
  });

  it("reports zotero-not-found when the locator dependency throws unexpectedly", () => {
    const { host, state } = createHost();
    const controller = createController(host, {
      locateZotero: () => {
        throw new Error("locator exploded");
      },
    });
    const result = controller.handleAction({ id: "ZotWispRefresh" });
    assert.deepEqual(result, { ok: false, reason: "zotero-not-found", command: "refresh" });
    assert.deepEqual(state.notifications, [MESSAGES.ZOTERO_NOT_FOUND]);
  });

  it("never lets a broken alert function escape as an uncaught macro error", () => {
    const { host } = createHost({
      notifyUser: () => {
        throw new Error("alert failed");
      },
    });
    const controller = createController(host);
    assert.doesNotThrow(() => controller.handleAction({ id: "ZotWispRefresh" }));
    const { host: noDocHost } = createHost({
      getActiveDocument: () => null,
      notifyUser: () => {
        throw new Error("alert failed");
      },
    });
    assert.equal(
      createController(noDocHost).handleAction({ id: "ZotWispRefresh" }).reason,
      "no-document",
    );
  });
});
