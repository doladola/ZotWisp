// SPDX-License-Identifier: GPL-3.0-or-later
import { commandForControlId } from "../shared/protocol.js";
import { buildIntegrationCommandLine } from "./command.js";
import { locateZotero } from "./locator.js";
import { MESSAGES, formatLaunchFailure } from "./messages.js";
import { resolveDocumentPath } from "./windows.js";

/**
 * @typedef {import("./locator.js").LocatorHost} LocatorHost
 */

/**
 * @typedef {Object} ControllerHost
 * @property {() => ({ Path?: unknown, Name?: unknown } | null | undefined)} getActiveDocument
 * @property {(message: string) => void} notifyUser
 * @property {(commandLine: string) => unknown} launch
 * @property {(path: string) => boolean} fileExists
 * @property {(name: string) => (string | null)} [getEnv]
 * @property {(request: import("./locator.js").RegistryRequest) => (string | null)} [readRegistryString]
 */

/**
 * @typedef {Object} ActionResult
 * @property {boolean} ok
 * @property {"launched" | "unknown-control" | "no-document" | "no-document-path" | "zotero-not-found" | "launch-failed"} reason
 * @property {string} [command]
 * @property {string} [commandLine]
 */

/**
 * @typedef {Object} ControllerDependencies
 * @property {typeof locateZotero} [locateZotero]
 * @property {typeof buildIntegrationCommandLine} [buildIntegrationCommandLine]
 */

/**
 * @param {ControllerHost} host
 * @param {ControllerDependencies} [dependencies]
 */
export function createController(host, dependencies) {
  if (!host || typeof host !== "object") {
    throw new TypeError("A host adapter is required");
  }
  var options = dependencies || {};
  var resolveZoteroExecutable =
    typeof options.locateZotero === "function" ? options.locateZotero : locateZotero;
  var assembleCommandLine =
    typeof options.buildIntegrationCommandLine === "function"
      ? options.buildIntegrationCommandLine
      : buildIntegrationCommandLine;

  /**
   * @param {string} message
   */
  function notify(message) {
    try {
      host.notifyUser(message);
    } catch (_error) {
      // Alerting must never escalate into an uncaught macro exception.
    }
  }

  /**
   * @param {any} control WPS passes a callable object with an `id` property.
   * @returns {ActionResult}
   */
  function handleAction(control) {
    // WPS CustomUI passes a function object with control properties. In unit
    // tests and other embedders, plain objects are accepted as well.
    var controlId =
      control && (typeof control === "object" || typeof control === "function")
        ? control.id
        : undefined;
    var command = commandForControlId(controlId);
    if (!command) {
      return { ok: false, reason: "unknown-control" };
    }

    /** @type {{ Path?: unknown, Name?: unknown } | null | undefined} */
    var documentInfo;
    try {
      documentInfo = host.getActiveDocument() || null;
    } catch (_error) {
      documentInfo = null;
    }
    if (!documentInfo) {
      notify(MESSAGES.NO_DOCUMENT);
      return { ok: false, reason: "no-document", command: command };
    }

    var documentPath = resolveDocumentPath(documentInfo);
    if (documentPath.length === 0) {
      notify(MESSAGES.NO_DOCUMENT_PATH);
      return { ok: false, reason: "no-document-path", command: command };
    }

    /** @type {string | null} */
    var zoteroExe;
    try {
      zoteroExe = resolveZoteroExecutable(/** @type {LocatorHost} */ (host));
    } catch (_error) {
      zoteroExe = null;
    }
    if (!zoteroExe) {
      notify(MESSAGES.ZOTERO_NOT_FOUND);
      return { ok: false, reason: "zotero-not-found", command: command };
    }

    /** @type {string} */
    var commandLine;
    try {
      commandLine = assembleCommandLine({
        zoteroExe: zoteroExe,
        command: command,
        documentPath: documentPath,
      });
    } catch (error) {
      notify(formatLaunchFailure(error));
      return { ok: false, reason: "launch-failed", command: command };
    }

    try {
      host.launch(commandLine);
    } catch (error) {
      notify(formatLaunchFailure(error));
      return { ok: false, reason: "launch-failed", command: command };
    }

    return { ok: true, reason: "launched", command: command, commandLine: commandLine };
  }

  return {
    handleAction: handleAction,
  };
}
