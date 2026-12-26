// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Windows path and command-line helpers with no dependency on WPS globals.
 * Written in ES5-compatible syntax for the JSA macro target.
 */

/**
 * @param {string} character
 * @param {number} count
 * @returns {string}
 */
function repeatCharacter(character, count) {
  var result = "";
  for (var index = 0; index < count; index += 1) {
    result += character;
  }
  return result;
}

/**
 * Join a Windows directory and a file name using the official VBA behavior
 * while avoiding doubled separators when the directory has a trailing slash.
 *
 * @param {string} directory
 * @param {string} fileName
 * @returns {string}
 */
export function joinWindowsPath(directory, fileName) {
  var name = typeof fileName === "string" ? fileName : "";
  if (name.length === 0) {
    return "";
  }
  var rawDirectory = typeof directory === "string" ? directory.replace(/\//g, "\\") : "";
  var normalizedDirectory = rawDirectory.replace(/\\+$/, "");
  if (normalizedDirectory.length === 0) {
    if (/^[\\/]+$/.test(rawDirectory)) {
      return "\\" + name;
    }
    return name;
  }
  return normalizedDirectory + "\\" + name;
}

/**
 * Resolve the path passed to Zotero for the active WPS document.
 * Mirrors the official VBA logic: `Path & "\" & Name`, or `Name` when
 * `Path` is empty (unsaved documents).
 *
 * @param {{ Path?: unknown, Name?: unknown } | null | undefined} documentInfo
 * @returns {string}
 */
export function resolveDocumentPath(documentInfo) {
  if (!documentInfo || typeof documentInfo !== "object") {
    return "";
  }
  var name = typeof documentInfo.Name === "string" ? documentInfo.Name : "";
  if (name.length === 0) {
    return "";
  }
  var directory = typeof documentInfo.Path === "string" ? documentInfo.Path : "";
  return joinWindowsPath(directory, name);
}

/**
 * Quote one argument using the CommandLineToArgvW / Microsoft C runtime rules.
 * Backslashes before a quote (and trailing backslashes) are doubled so the
 * receiving process receives the exact original argument.
 *
 * @param {unknown} value
 * @param {boolean} [alwaysQuote]
 * @returns {string}
 */
export function quoteWindowsArgument(value, alwaysQuote) {
  var forceQuotes = alwaysQuote === true;
  var text = value === null || value === undefined ? "" : String(value);
  if (text.length === 0) {
    return '""';
  }
  if (!forceQuotes && !/[\s"]/.test(text)) {
    return text;
  }
  var result = '"';
  var backslashes = 0;
  for (var index = 0; index < text.length; index += 1) {
    var character = text.charAt(index);
    if (character === "\\") {
      backslashes += 1;
      continue;
    }
    if (character === '"') {
      result += repeatCharacter("\\", backslashes * 2 + 1) + '"';
      backslashes = 0;
      continue;
    }
    if (backslashes > 0) {
      result += repeatCharacter("\\", backslashes);
      backslashes = 0;
    }
    result += character;
  }
  if (backslashes > 0) {
    result += repeatCharacter("\\", backslashes * 2);
  }
  return result + '"';
}
