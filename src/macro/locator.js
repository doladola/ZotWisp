// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Locate zotero.exe without touching the network.
 *
 * Fast path: two standard installation paths checked with the built-in JSA
 * FileSystem API (no native library loading, no WPS permission prompt).
 *
 * Extended fallback (only when no standard path exists): environment
 * variables and the documented Windows registry locations. In WPS this path
 * uses the JSA ffi bridge to read values, so WPS may ask the user once for
 * permission to load Windows system libraries. Custom installations are found
 * after the user allows it; default installations never reach this code.
 */

export var ZOTERO_EXE_NAME = "zotero.exe";
export var ZOTERO_PATH_ENV = "ZOTWISP_ZOTERO_PATH";
export var APP_PATHS_KEY = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\zotero.exe";
export var ZOTERO_ROOT_KEY = "SOFTWARE\\Zotero\\Zotero";

export var STANDARD_ZOTERO_PATHS = Object.freeze([
  "C:\\Program Files\\Zotero\\zotero.exe",
  "C:\\Program Files (x86)\\Zotero\\zotero.exe",
]);

export var HIVES = Object.freeze(["HKCU", "HKLM"]);
export var REGISTRY_VIEWS = Object.freeze(["default", "view64", "view32"]);

/**
 * @typedef {Object} RegistryRequest
 * @property {"HKCU" | "HKLM"} hive
 * @property {"default" | "view64" | "view32"} [view]
 * @property {string} subkey
 * @property {string} [value]
 */

/**
 * @typedef {Object} LocatorHost
 * @property {(path: string) => boolean} fileExists
 * @property {(name: string) => (string | null)} [getEnv]
 * @property {(request: RegistryRequest) => (string | null)} [readRegistryString]
 */

/**
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeCandidate(value) {
  if (typeof value !== "string") {
    return "";
  }
  var candidate = value.trim();
  if (
    candidate.length >= 2 &&
    candidate.charAt(0) === '"' &&
    candidate.charAt(candidate.length - 1) === '"'
  ) {
    candidate = candidate.slice(1, -1).trim();
  }
  return candidate;
}

/**
 * @param {string} base
 * @param {string} relative
 * @returns {string}
 */
function joinBasePath(base, relative) {
  var normalizedBase = normalizeCandidate(base);
  if (normalizedBase.length === 0) {
    return "";
  }
  return normalizedBase.replace(/[\\/]+$/, "") + "\\" + relative;
}

/**
 * @param {LocatorHost | null | undefined} host
 * @param {string} path
 * @returns {boolean}
 */
function safeFileExists(host, path) {
  if (!host || typeof host.fileExists !== "function") {
    return false;
  }
  try {
    return host.fileExists(path) === true;
  } catch (_error) {
    return false;
  }
}

/**
 * @param {LocatorHost | null | undefined} host
 * @param {string} name
 * @returns {string}
 */
function safeEnvironment(host, name) {
  if (!host || typeof host.getEnv !== "function") {
    return "";
  }
  try {
    var value = host.getEnv(name);
    return typeof value === "string" ? value : "";
  } catch (_error) {
    return "";
  }
}

/**
 * @param {LocatorHost | null | undefined} host
 * @param {RegistryRequest} request
 * @returns {string}
 */
function safeRegistry(host, request) {
  if (!host || typeof host.readRegistryString !== "function") {
    return "";
  }
  try {
    var value = host.readRegistryString(request);
    return typeof value === "string" ? value : "";
  } catch (_error) {
    return "";
  }
}

/**
 * @param {LocatorHost} host
 * @returns {string | null}
 */
export function locateZotero(host) {
  if (!host || typeof host !== "object") {
    return null;
  }

  /** @type {Record<string, boolean>} */
  var seen = {};

  /**
   * @param {string} raw
   * @returns {string | null}
   */
  var consider = function (raw) {
    var candidate = normalizeCandidate(raw);
    if (candidate.length === 0) {
      return null;
    }
    var key = "path:" + candidate.toLowerCase();
    if (seen[key] === true) {
      return null;
    }
    seen[key] = true;
    return safeFileExists(host, candidate) ? candidate : null;
  };

  // Phase 1: standard paths only (JSA FileSystem, no ffi).
  var found;
  var standardIndex;
  for (standardIndex = 0; standardIndex < STANDARD_ZOTERO_PATHS.length; standardIndex += 1) {
    found = consider(STANDARD_ZOTERO_PATHS[standardIndex]);
    if (found) {
      return found;
    }
  }

  // Phase 2: explicit override and environment-expanded paths (ffi fallback).
  found = consider(normalizeCandidate(safeEnvironment(host, ZOTERO_PATH_ENV)));
  if (found) {
    return found;
  }

  var environmentBases = [
    ["ProgramFiles", "Zotero\\zotero.exe"],
    ["ProgramFiles(x86)", "Zotero\\zotero.exe"],
    ["LOCALAPPDATA", "Programs\\Zotero\\zotero.exe"],
    ["LOCALAPPDATA", "Zotero\\zotero.exe"],
  ];
  var envIndex;
  for (envIndex = 0; envIndex < environmentBases.length; envIndex += 1) {
    var variableName = environmentBases[envIndex][0];
    var relativePath = environmentBases[envIndex][1];
    var baseValue = safeEnvironment(host, variableName);
    if (baseValue.length > 0) {
      found = consider(joinBasePath(baseValue, relativePath));
      if (found) {
        return found;
      }
    }
  }

  // Phase 3: App Paths registry entries (ffi fallback).
  var hiveIndex;
  var viewIndex;
  for (hiveIndex = 0; hiveIndex < HIVES.length; hiveIndex += 1) {
    for (viewIndex = 0; viewIndex < REGISTRY_VIEWS.length; viewIndex += 1) {
      found = consider(
        safeRegistry(host, {
          hive: /** @type {"HKCU" | "HKLM"} */ (HIVES[hiveIndex]),
          view: /** @type {"default" | "view64" | "view32"} */ (REGISTRY_VIEWS[viewIndex]),
          subkey: APP_PATHS_KEY,
          value: "",
        }),
      );
      if (found) {
        return found;
      }
    }
  }

  // Phase 4: Zotero installer registry keys (ffi fallback).
  for (hiveIndex = 0; hiveIndex < HIVES.length; hiveIndex += 1) {
    for (viewIndex = 0; viewIndex < REGISTRY_VIEWS.length; viewIndex += 1) {
      var hive = /** @type {"HKCU" | "HKLM"} */ (HIVES[hiveIndex]);
      var view = /** @type {"default" | "view64" | "view32"} */ (REGISTRY_VIEWS[viewIndex]);
      var version = normalizeCandidate(
        safeRegistry(host, {
          hive: hive,
          view: view,
          subkey: ZOTERO_ROOT_KEY,
          value: "CurrentVersion",
        }),
      );
      if (version.length === 0) {
        continue;
      }
      var versionedRoot = ZOTERO_ROOT_KEY + "\\" + version;
      found = consider(
        safeRegistry(host, {
          hive: hive,
          view: view,
          subkey: versionedRoot + "\\Main",
          value: "PathToExe",
        }),
      );
      if (found) {
        return found;
      }
      var installDir = safeRegistry(host, {
        hive: hive,
        view: view,
        subkey: versionedRoot + "\\Main",
        value: "Install Directory",
      });
      if (installDir.length > 0) {
        found = consider(joinBasePath(installDir, ZOTERO_EXE_NAME));
        if (found) {
          return found;
        }
      }
      found = consider(
        safeRegistry(host, {
          hive: hive,
          view: view,
          subkey: "SOFTWARE\\Zotero\\Zotero " + version + "\\bin",
          value: "PathToExe",
        }),
      );
      if (found) {
        return found;
      }
    }
  }

  return null;
}
