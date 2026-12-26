// SPDX-License-Identifier: GPL-3.0-or-later
import { AGENT, TEMPLATE_VERSION, isAllowedCommand } from "../shared/protocol.js";
import { quoteWindowsArgument } from "./windows.js";

/**
 * @typedef {Object} IntegrationCommandOptions
 * @property {string} zoteroExe Absolute path to zotero.exe.
 * @property {string} command One of the seven Zotero integration commands.
 * @property {string} documentPath Path of the active WPS document.
 */

/**
 * Build the complete command line passed to `Shell(commandLine, 1)`.
 * The argument order is fixed and verified against Zotero's WinWord agent.
 *
 * @param {IntegrationCommandOptions} options
 * @returns {string}
 */
export function buildIntegrationCommandLine(options) {
  if (!options || typeof options !== "object") {
    throw new TypeError("Integration command options are required");
  }
  const executable = typeof options.zoteroExe === "string" ? options.zoteroExe.trim() : "";
  if (executable.length === 0) {
    throw new TypeError("A Zotero executable path is required");
  }
  if (!isAllowedCommand(options.command)) {
    throw new RangeError("Unsupported Zotero integration command");
  }
  if (typeof options.documentPath !== "string" || options.documentPath.length === 0) {
    throw new TypeError("A document path is required");
  }

  return [
    quoteWindowsArgument(executable, true),
    "-silent",
    "-ZoteroIntegrationAgent",
    AGENT,
    "-ZoteroIntegrationCommand",
    options.command,
    "-ZoteroIntegrationDocument",
    quoteWindowsArgument(options.documentPath, true),
    "-ZoteroIntegrationTemplateVersion",
    TEMPLATE_VERSION,
  ].join(" ");
}
