// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Integration protocol shared by the macro runtime, ribbon generator, and tests.
 * Values mirror Zotero's official WinWord integration agent command line.
 *
 * This file is bundled into the ES5 macro output; keep it free of syntax
 * that esbuild cannot lower to ES5 (const/let, arrows, default parameters).
 */

export var AGENT = "WinWord";
export var TEMPLATE_VERSION = "1";
export var ON_ACTION_CALLBACK = "ZotWispOnAction";
export var ON_LOAD_CALLBACK = "rxIRibbonUI_onLoad";

export var COMMANDS = Object.freeze({
  ADD_EDIT_CITATION: "addEditCitation",
  ADD_EDIT_BIBLIOGRAPHY: "addEditBibliography",
  ADD_NOTE: "addNote",
  ADD_ANNOTATION: "addAnnotation",
  SET_DOC_PREFS: "setDocPrefs",
  REFRESH: "refresh",
  UNLINK_CITATIONS: "removeCodes",
});

/** @type {ReadonlyArray<string>} */
export var COMMAND_LIST = Object.freeze([
  COMMANDS.ADD_EDIT_CITATION,
  COMMANDS.ADD_EDIT_BIBLIOGRAPHY,
  COMMANDS.ADD_NOTE,
  COMMANDS.ADD_ANNOTATION,
  COMMANDS.SET_DOC_PREFS,
  COMMANDS.REFRESH,
  COMMANDS.UNLINK_CITATIONS,
]);

/**
 * Stable control identifiers in ribbon order.
 * @type {ReadonlyArray<Readonly<{ id: string, command: string }>>}
 */
export var BUTTONS = Object.freeze([
  Object.freeze({ id: "ZotWispAddEditCitation", command: COMMANDS.ADD_EDIT_CITATION }),
  Object.freeze({ id: "ZotWispAddEditBibliography", command: COMMANDS.ADD_EDIT_BIBLIOGRAPHY }),
  Object.freeze({ id: "ZotWispAddNote", command: COMMANDS.ADD_NOTE }),
  Object.freeze({ id: "ZotWispAddAnnotation", command: COMMANDS.ADD_ANNOTATION }),
  Object.freeze({ id: "ZotWispDocumentPreferences", command: COMMANDS.SET_DOC_PREFS }),
  Object.freeze({ id: "ZotWispRefresh", command: COMMANDS.REFRESH }),
  Object.freeze({ id: "ZotWispUnlinkCitations", command: COMMANDS.UNLINK_CITATIONS }),
]);

/** @type {Readonly<Record<string, string>>} */
export var COMMAND_BY_CONTROL_ID = Object.freeze({
  ZotWispAddEditCitation: COMMANDS.ADD_EDIT_CITATION,
  ZotWispAddEditBibliography: COMMANDS.ADD_EDIT_BIBLIOGRAPHY,
  ZotWispAddNote: COMMANDS.ADD_NOTE,
  ZotWispAddAnnotation: COMMANDS.ADD_ANNOTATION,
  ZotWispDocumentPreferences: COMMANDS.SET_DOC_PREFS,
  ZotWispRefresh: COMMANDS.REFRESH,
  ZotWispUnlinkCitations: COMMANDS.UNLINK_CITATIONS,
});

/**
 * @param {unknown} controlId
 * @returns {string | null}
 */
export function commandForControlId(controlId) {
  if (typeof controlId !== "string") {
    return null;
  }
  if (!Object.prototype.hasOwnProperty.call(COMMAND_BY_CONTROL_ID, controlId)) {
    return null;
  }
  return COMMAND_BY_CONTROL_ID[controlId];
}

/**
 * @param {unknown} command
 * @returns {boolean}
 */
export function isAllowedCommand(command) {
  return typeof command === "string" && COMMAND_LIST.indexOf(command) !== -1;
}
