// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APP_PATHS_KEY,
  ZOTERO_PATH_ENV,
  ZOTERO_ROOT_KEY,
  locateZotero,
  normalizeCandidate,
} from "../../src/macro/locator.js";
import { createFakeLocatorHost, registryKey } from "../helpers/fake-host.mjs";

const STANDARD_64 = "C:\\Program Files\\Zotero\\zotero.exe";
const STANDARD_32 = "C:\\Program Files (x86)\\Zotero\\zotero.exe";

describe("normalizeCandidate", () => {
  it("trims whitespace and matching surrounding quotes", () => {
    assert.equal(normalizeCandidate("  C:\\Apps\\zotero.exe  "), "C:\\Apps\\zotero.exe");
    assert.equal(
      normalizeCandidate('  "C:\\Apps\\Zotero\\zotero.exe"  '),
      "C:\\Apps\\Zotero\\zotero.exe",
    );
    assert.equal(normalizeCandidate('"C:\\Apps\\a"b.exe"'), 'C:\\Apps\\a"b.exe');
    assert.equal(normalizeCandidate('"'), '"');
    assert.equal(normalizeCandidate(""), "");
    assert.equal(normalizeCandidate(null), "");
    assert.equal(normalizeCandidate(42), "");
  });
});

describe("locateZotero - standard paths (no ffi)", () => {
  it("finds the 64-bit default installation without touching env or registry", () => {
    const calls = { fileExists: [], getEnv: [], registry: [] };
    const { host } = createFakeLocatorHost({ files: [STANDARD_64], calls });
    assert.equal(locateZotero(host), STANDARD_64);
    assert.deepEqual(calls.getEnv, []);
    assert.deepEqual(calls.registry, []);
    assert.deepEqual(calls.fileExists, [STANDARD_64]);
  });

  it("falls back to the 32-bit default directory and prefers 64-bit when both exist", () => {
    const x86Only = createFakeLocatorHost({ files: [STANDARD_32] });
    assert.equal(locateZotero(x86Only.host), STANDARD_32);
    assert.deepEqual(x86Only.calls.fileExists, [STANDARD_64, STANDARD_32]);

    const both = createFakeLocatorHost({ files: [STANDARD_64, STANDARD_32] });
    assert.equal(locateZotero(both.host), STANDARD_64);
    assert.deepEqual(both.calls.fileExists, [STANDARD_64]);
  });

  it("never calls env or registry probes that are absent from the host", () => {
    const host = { fileExists: () => false };
    assert.equal(locateZotero(host), null);
  });

  it("returns null for missing or invalid hosts", () => {
    assert.equal(locateZotero(null), null);
    assert.equal(locateZotero(undefined), null);
    assert.equal(locateZotero("host"), null);
    assert.equal(locateZotero({}), null);
  });
});

describe("locateZotero - environment fallback", () => {
  it("honours ZOTWISP_ZOTERO_PATH before derived paths", () => {
    const custom = "D:\\Tools\\Zotero\\zotero.exe";
    const { host, calls } = createFakeLocatorHost({
      files: [custom, "E:\\Program Files\\Zotero\\zotero.exe"],
      env: {
        [ZOTERO_PATH_ENV]: `"${custom}"`,
        ProgramFiles: "E:\\Program Files",
      },
    });
    assert.equal(locateZotero(host), custom);
    assert.deepEqual(calls.getEnv, [ZOTERO_PATH_ENV]);
  });

  it("expands ProgramFiles, ProgramFiles(x86), and LOCALAPPDATA candidates in order", () => {
    const cases = [
      {
        env: { ProgramFiles: '  "E:\\Program Files\\"  ' },
        expected: "E:\\Program Files\\Zotero\\zotero.exe",
      },
      {
        env: { "ProgramFiles(x86)": "E:\\Program Files (x86)" },
        expected: "E:\\Program Files (x86)\\Zotero\\zotero.exe",
      },
      {
        env: { LOCALAPPDATA: "C:\\Users\\example\\AppData\\Local" },
        expected: "C:\\Users\\example\\AppData\\Local\\Programs\\Zotero\\zotero.exe",
      },
    ];
    for (const testCase of cases) {
      const { host } = createFakeLocatorHost({ files: [testCase.expected], env: testCase.env });
      assert.equal(locateZotero(host), testCase.expected);
    }

    const allFiles = [
      "E:\\PF\\Zotero\\zotero.exe",
      "F:\\PF86\\Zotero\\zotero.exe",
      "L:\\Local\\Programs\\Zotero\\zotero.exe",
      "L:\\Local\\Zotero\\zotero.exe",
    ];
    const allEnv = {
      ProgramFiles: "E:\\PF",
      "ProgramFiles(x86)": "F:\\PF86",
      LOCALAPPDATA: "L:\\Local",
    };
    for (let index = 0; index < allFiles.length; index += 1) {
      const subset = allFiles.slice(index);
      const { host } = createFakeLocatorHost({ files: subset, env: allEnv });
      assert.equal(locateZotero(host), allFiles[index]);
    }
  });

  it("ignores empty, missing, null, and throwing env probes", () => {
    const { host } = createFakeLocatorHost({
      env: {
        [ZOTERO_PATH_ENV]: "   ",
        ProgramFiles: new Error("boom"),
        "ProgramFiles(x86)": null,
        LOCALAPPDATA: "",
      },
    });
    assert.equal(locateZotero(host), null);
  });

  it("skips candidates whose env value does not point to an existing file", () => {
    const custom = "D:\\Tools\\Zotero\\zotero.exe";
    const { host } = createFakeLocatorHost({
      files: [custom],
      env: { [ZOTERO_PATH_ENV]: "D:\\Missing\\zotero.exe", ProgramFiles: "D:\\Tools" },
    });
    assert.equal(locateZotero(host), "D:\\Tools\\Zotero\\zotero.exe");
  });

  it("ignores whitespace-only environment bases and registry install directories", () => {
    const custom = "D:\\Good\\zotero.exe";
    const version = "11.0";
    const { host } = createFakeLocatorHost({
      files: [custom],
      env: { ProgramFiles: "   ", LOCALAPPDATA: "  " },
      registry: {
        [registryKey("HKCU", "default", ZOTERO_ROOT_KEY, "CurrentVersion")]: version,
        [registryKey(
          "HKCU",
          "default",
          `${ZOTERO_ROOT_KEY}\\${version}\\Main`,
          "Install Directory",
        )]: "   ",
        [registryKey("HKCU", "default", `SOFTWARE\\Zotero\\Zotero ${version}\\bin`, "PathToExe")]:
          custom,
      },
    });
    assert.equal(locateZotero(host), custom);
  });
});

describe("locateZotero - registry fallback", () => {
  it("reads App Paths from HKCU first, stripping surrounding quotes", () => {
    const custom = "D:\\Portable Zotero\\zotero.exe";
    const { host, calls } = createFakeLocatorHost({
      files: [custom],
      registry: {
        [registryKey("HKCU", "default", APP_PATHS_KEY, "")]: `"${custom}"`,
        [registryKey("HKLM", "view64", APP_PATHS_KEY, "")]: STANDARD_64,
      },
    });
    assert.equal(locateZotero(host), custom);
    assert.equal(calls.registry[0], registryKey("HKCU", "default", APP_PATHS_KEY, ""));
  });

  it("finds a 64-bit registry view entry when the default view misses", () => {
    const custom = "D:\\Apps\\Zotero\\zotero.exe";
    const { host, calls } = createFakeLocatorHost({
      files: [custom],
      registry: {
        [registryKey("HKLM", "view64", APP_PATHS_KEY, "")]: custom,
      },
    });
    assert.equal(locateZotero(host), custom);
    assert.ok(calls.registry.includes(registryKey("HKLM", "view64", APP_PATHS_KEY, "")));
  });

  it("falls back to HKLM when HKCU does not contain Zotero", () => {
    const { host } = createFakeLocatorHost({
      files: [STANDARD_64],
      registry: {
        [registryKey("HKLM", "default", APP_PATHS_KEY, "")]: STANDARD_64,
      },
    });
    assert.equal(locateZotero(host), STANDARD_64);
  });

  it("resolves CurrentVersion -> Main\\PathToExe, Install Directory, and legacy bin key", () => {
    const version = "11.0 (en-US)";
    const pathToExe = "D:\\Zotero Install\\zotero.exe";
    const { host } = createFakeLocatorHost({
      files: [pathToExe],
      registry: {
        [registryKey("HKCU", "default", ZOTERO_ROOT_KEY, "CurrentVersion")]: ` ${version} `,
        [registryKey("HKCU", "default", `${ZOTERO_ROOT_KEY}\\${version}\\Main`, "PathToExe")]:
          pathToExe,
      },
    });
    assert.equal(locateZotero(host), pathToExe);

    const installDirCandidate = "D:\\InstallDir\\Zotero\\zotero.exe";
    const { host: dirHost } = createFakeLocatorHost({
      files: [installDirCandidate],
      registry: {
        [registryKey("HKCU", "default", ZOTERO_ROOT_KEY, "CurrentVersion")]: version,
        [registryKey(
          "HKCU",
          "default",
          `${ZOTERO_ROOT_KEY}\\${version}\\Main`,
          "Install Directory",
        )]: "D:\\InstallDir\\Zotero\\",
      },
    });
    assert.equal(locateZotero(dirHost), installDirCandidate);

    const binCandidate = "D:\\LegacyBin\\zotero.exe";
    const { host: binHost } = createFakeLocatorHost({
      files: [binCandidate],
      registry: {
        [registryKey("HKLM", "view64", ZOTERO_ROOT_KEY, "CurrentVersion")]: version,
        [registryKey("HKLM", "view64", `SOFTWARE\\Zotero\\Zotero ${version}\\bin`, "PathToExe")]:
          binCandidate,
      },
    });
    assert.equal(locateZotero(binHost), binCandidate);
  });

  it("continues after missing files, malformed values, and throwing probes", () => {
    const version = "11.0";
    const custom = "D:\\Good\\zotero.exe";
    const { host } = createFakeLocatorHost({
      files: [custom],
      env: { ProgramFiles: new Error("env failed") },
      registry: {
        [registryKey("HKCU", "default", APP_PATHS_KEY, "")]: "D:\\Missing\\zotero.exe",
        [registryKey("HKLM", "default", APP_PATHS_KEY, "")]: new Error("registry failed"),
        [registryKey("HKLM", "view64", ZOTERO_ROOT_KEY, "CurrentVersion")]: version,
        [registryKey("HKLM", "view64", `${ZOTERO_ROOT_KEY}\\${version}\\Main`, "PathToExe")]: "   ",
        [registryKey("HKLM", "view64", `SOFTWARE\\Zotero\\Zotero ${version}\\bin`, "PathToExe")]:
          custom,
      },
    });
    assert.equal(locateZotero(host), custom);
  });
});

describe("locateZotero - deduplication and defensive behavior", () => {
  it("checks each normalized candidate at most once (case-insensitive)", () => {
    const calls = { fileExists: [], getEnv: [], registry: [] };
    const custom = "D:\\Tools\\Zotero\\zotero.exe";
    const { host } = createFakeLocatorHost({
      files: [custom],
      env: { ProgramFiles: "c:\\program files", LOCALAPPDATA: "D:\\Tools" },
      calls,
    });
    assert.equal(locateZotero(host), custom);
    const standardChecks = calls.fileExists.filter(
      (value) => value.toLowerCase() === STANDARD_64.toLowerCase(),
    );
    assert.equal(standardChecks.length, 1);
  });

  it("treats non-boolean truthy fileExists results as non-files and swallows throws", () => {
    /** @type {any} */
    const truthyHost = { fileExists: () => 1 };
    assert.equal(locateZotero(truthyHost), null);

    const throwing = {
      fileExists() {
        throw new Error("fs failure");
      },
    };
    assert.equal(locateZotero(throwing), null);
  });
});
