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

export const ZOTERO_EXE_NAME = "zotero.exe";
export const ZOTERO_PATH_ENV = "ZOTWISP_ZOTERO_PATH";
export const APP_PATHS_KEY = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\zotero.exe";
export const ZOTERO_ROOT_KEY = "SOFTWARE\\Zotero\\Zotero";

export const STANDARD_ZOTERO_PATHS = Object.freeze([
  "C:\\Program Files\\Zotero\\zotero.exe",
  "C:\\Program Files (x86)\\Zotero\\zotero.exe",
]);

export const HIVES = Object.freeze(["HKCU", "HKLM"]);
export const REGISTRY_VIEWS = Object.freeze(["default", "view64", "view32"]);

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
  let candidate = value.trim();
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
  const normalizedBase = normalizeCandidate(base);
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
  } catch {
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
    const value = host.getEnv(name);
    return typeof value === "string" ? value : "";
  } catch {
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
    const value = host.readRegistryString(request);
    return typeof value === "string" ? value : "";
  } catch {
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
  const seen = {};

  /**
   * @param {string} raw
   * @returns {string | null}
   */
  function consider(raw) {
    const candidate = normalizeCandidate(raw);
    if (candidate.length === 0) {
      return null;
    }
    const key = "path:" + candidate.toLowerCase();
    if (seen[key] === true) {
      return null;
    }
    seen[key] = true;
    return safeFileExists(host, candidate) ? candidate : null;
  }

  // Phase 1: standard paths only (JSA FileSystem, no ffi).
  for (let index = 0; index < STANDARD_ZOTERO_PATHS.length; index += 1) {
    const found = consider(STANDARD_ZOTERO_PATHS[index]);
    if (found) {
      return found;
    }
  }

  // Phase 2: explicit override and environment-expanded paths (ffi fallback).
  const override = normalizeCandidate(safeEnvironment(host, ZOTERO_PATH_ENV));
  let found = consider(override);
  if (found) {
    return found;
  }

  const environmentBases = [
    ["ProgramFiles", "Zotero\\zotero.exe"],
    ["ProgramFiles(x86)", "Zotero\\zotero.exe"],
    ["LOCALAPPDATA", "Programs\\Zotero\\zotero.exe"],
    ["LOCALAPPDATA", "Zotero\\zotero.exe"],
  ];
  for (let index = 0; index < environmentBases.length; index += 1) {
    const variableName = environmentBases[index][0];
    const relativePath = environmentBases[index][1];
    const baseValue = safeEnvironment(host, variableName);
    if (baseValue.length > 0) {
      found = consider(joinBasePath(baseValue, relativePath));
      if (found) {
        return found;
      }
    }
  }

  // Phase 3: App Paths registry entries (ffi fallback).
  for (let hiveIndex = 0; hiveIndex < HIVES.length; hiveIndex += 1) {
    for (let viewIndex = 0; viewIndex < REGISTRY_VIEWS.length; viewIndex += 1) {
      const value = safeRegistry(host, {
        hive: /** @type {"HKCU" | "HKLM"} */ (HIVES[hiveIndex]),
        view: /** @type {"default" | "view64" | "view32"} */ (REGISTRY_VIEWS[viewIndex]),
        subkey: APP_PATHS_KEY,
        value: "",
      });
      found = consider(value);
      if (found) {
        return found;
      }
    }
  }

  // Phase 4: Zotero installer registry keys (ffi fallback).
  for (let hiveIndex = 0; hiveIndex < HIVES.length; hiveIndex += 1) {
    const hive = /** @type {"HKCU" | "HKLM"} */ (HIVES[hiveIndex]);
    for (let viewIndex = 0; viewIndex < REGISTRY_VIEWS.length; viewIndex += 1) {
      const view = /** @type {"default" | "view64" | "view32"} */ (REGISTRY_VIEWS[viewIndex]);
      const version = normalizeCandidate(
        safeRegistry(host, {
          hive,
          view,
          subkey: ZOTERO_ROOT_KEY,
          value: "CurrentVersion",
        }),
      );
      if (version.length === 0) {
        continue;
      }
      const versionedRoot = ZOTERO_ROOT_KEY + "\\" + version;
      found = consider(
        safeRegistry(host, {
          hive,
          view,
          subkey: versionedRoot + "\\Main",
          value: "PathToExe",
        }),
      );
      if (found) {
        return found;
      }
      const installDir = safeRegistry(host, {
        hive,
        view,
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
          hive,
          view,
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
