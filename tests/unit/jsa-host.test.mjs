// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createJsaHost } from "../../src/macro/jsa-host.js";

/**
 * Build an in-memory JSA runtime for host adapter tests.
 *
 * @param {{
 *   application?: any,
 *   shell?: any,
 *   alert?: any,
 *   fileSystem?: any,
 *   ffi?: any,
 *   FFI?: any,
 *   env?: Record<string, string>,
 *   registry?: Record<string, string>,
 *   failLibrary?: string,
 *   registryStatus?: (request: any) => number | undefined,
 * }} [options]
 */
function createRuntime(options = {}) {
  const calls = {
    alerts: [],
    shells: [],
    loads: [],
    env: [],
    registry: [],
    bufferType: 0,
    bigIntToPointer: [],
  };
  const env = options.env ?? {};
  const registry = options.registry ?? {};
  const BufferType = class {
    constructor() {
      this.value = 0;
    }
    write(value) {
      this.value = value;
    }
    read() {
      return this.value;
    }
    ref() {
      return this;
    }
  };
  const ffi = {
    LoadLibrary(name, declarations) {
      calls.loads.push({ name, declarations });
      if (options.failLibrary === name) {
        throw new Error(`denied loading ${name}`);
      }
      if (name === "kernel32") {
        return {
          GetEnvironmentVariableW(variableName, buffer, size) {
            calls.env.push({ variableName, size });
            const value = Object.prototype.hasOwnProperty.call(env, variableName)
              ? env[variableName]
              : undefined;
            if (value === undefined) {
              return 0;
            }
            const target = new Uint16Array(buffer);
            const copyLength = Math.min(value.length, size - 1);
            for (let index = 0; index < copyLength; index += 1) {
              target[index] = value.charCodeAt(index);
            }
            target[copyLength] = 0;
            return value.length;
          },
        };
      }
      if (name === "advapi32") {
        return {
          RegGetValueW(hkey, subkey, valueName, flags, typePointer, dataBuffer, sizeBuffer) {
            const request = { hkey, subkey, valueName, flags, typePointer };
            calls.registry.push(request);
            const status = options.registryStatus
              ? options.registryStatus(request, sizeBuffer)
              : undefined;
            if (status !== undefined) {
              return status;
            }
            const hive = hkey === 0x80000001 ? "HKCU" : hkey === 0x80000002 ? "HKLM" : "";
            const value = registry[`${hive}|${subkey}|${valueName}`];
            if (value === undefined) {
              return 2;
            }
            const target = new Uint16Array(dataBuffer);
            for (let index = 0; index < value.length; index += 1) {
              target[index] = value.charCodeAt(index);
            }
            target[value.length] = 0;
            sizeBuffer.write((value.length + 1) * 2);
            return 0;
          },
        };
      }
      throw new Error(`unexpected library ${name}`);
    },
    Buffer(type) {
      calls.bufferType += 1;
      assert.equal(type, "uint32");
      return BufferType;
    },
  };
  const FFI = {
    BigIntToPointer(value) {
      calls.bigIntToPointer.push(value);
      return value;
    },
  };
  const runtime = {
    application: () => ("application" in options ? options.application : null),
    shell: () => ("shell" in options ? options.shell : null),
    alert: () => ("alert" in options ? options.alert : null),
    fileSystem: () => ("fileSystem" in options ? options.fileSystem : null),
    ffi: () => ("ffi" in options ? options.ffi : ffi),
    FFI: () => ("FFI" in options ? options.FFI : FFI),
  };
  return { runtime, calls };
}

describe("createJsaHost - document and host actions", () => {
  it("returns a detached copy of Path and Name from ActiveDocument", () => {
    const document = { Path: "D:\\Docs", Name: "file.docx", Extra: "ignored" };
    const { runtime } = createRuntime({ application: { ActiveDocument: document } });
    const result = createJsaHost(runtime).getActiveDocument();
    assert.deepEqual(result, { Path: "D:\\Docs", Name: "file.docx" });
    assert.notEqual(result, document);
  });

  it("normalizes non-string document properties and missing documents", () => {
    const { runtime } = createRuntime({ application: { ActiveDocument: { Path: 5, Name: null } } });
    assert.deepEqual(createJsaHost(runtime).getActiveDocument(), { Path: "", Name: "" });
    for (const application of [null, undefined, {}, { ActiveDocument: null }]) {
      const built = createRuntime({ application });
      assert.equal(createJsaHost(built.runtime).getActiveDocument(), null);
    }
  });

  it("forwards notifications to alert and launch calls to Shell with style 1", () => {
    const { runtime, calls } = createRuntime({
      alert: (message) => calls.alerts.push(message),
      shell: (commandLine, style) => calls.shells.push({ commandLine, style }),
    });
    const host = createJsaHost(runtime);
    host.notifyUser("hello");
    host.launch('"C:\\Zotero\\zotero.exe" -silent');
    assert.deepEqual(calls.alerts, ["hello"]);
    assert.deepEqual(calls.shells, [{ commandLine: '"C:\\Zotero\\zotero.exe" -silent', style: 1 }]);
  });

  it("throws clear errors when WPS alert or Shell is unavailable", () => {
    const { runtime } = createRuntime();
    const host = createJsaHost(runtime);
    assert.throws(() => host.notifyUser("x"), /WPS alert function is unavailable/);
    assert.throws(() => host.launch("x"), /WPS Shell function is unavailable/);
  });

  it("resolves the default runtime lazily from WPS globals", () => {
    const previous = {
      Application: Object.getOwnPropertyDescriptor(globalThis, "Application"),
      FileSystem: Object.getOwnPropertyDescriptor(globalThis, "FileSystem"),
      alert: Object.getOwnPropertyDescriptor(globalThis, "alert"),
    };
    try {
      Object.defineProperty(globalThis, "Application", {
        configurable: true,
        writable: true,
        value: { ActiveDocument: { Path: "D:\\Docs", Name: "file.docx" } },
      });
      Object.defineProperty(globalThis, "FileSystem", {
        configurable: true,
        writable: true,
        value: { stat: () => ({ isFile: () => true }) },
      });
      Object.defineProperty(globalThis, "alert", {
        configurable: true,
        writable: true,
        value: () => {},
      });
      const host = createJsaHost();
      assert.deepEqual(host.getActiveDocument(), { Path: "D:\\Docs", Name: "file.docx" });
      assert.equal(host.fileExists("C:\\Program Files\\Zotero\\zotero.exe"), true);
      assert.doesNotThrow(() => host.notifyUser("x"));
    } finally {
      for (const key of Object.keys(previous)) {
        const descriptor = previous[key];
        if (descriptor) {
          Object.defineProperty(globalThis, key, descriptor);
        } else {
          delete globalThis[key];
        }
      }
    }
  });

  it("returns safe failures when all WPS globals are absent", () => {
    const names = ["Application", "Shell", "alert", "FileSystem", "ffi", "FFI"];
    const previous = Object.fromEntries(
      names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
    );
    try {
      for (const name of names) {
        delete globalThis[name];
      }
      const host = createJsaHost();
      assert.equal(host.getActiveDocument(), null);
      assert.equal(host.fileExists("C:\\Program Files\\Zotero\\zotero.exe"), false);
      assert.throws(() => host.notifyUser("x"), /WPS alert function is unavailable/);
      assert.throws(() => host.launch("x"), /WPS Shell function is unavailable/);
      assert.equal(host.getEnv("ProgramFiles"), null);
      assert.equal(host.readRegistryString({ hive: "HKCU", subkey: "SOFTWARE\\Zotero" }), null);
    } finally {
      for (const name of names) {
        const descriptor = previous[name];
        if (descriptor) {
          Object.defineProperty(globalThis, name, descriptor);
        }
      }
    }
  });

  it("resolves global Shell, ffi, and FFI lazily when overrides are absent", () => {
    const previous = {
      Shell: Object.getOwnPropertyDescriptor(globalThis, "Shell"),
      ffi: Object.getOwnPropertyDescriptor(globalThis, "ffi"),
      FFI: Object.getOwnPropertyDescriptor(globalThis, "FFI"),
    };
    const recorded = [];
    const { runtime } = createRuntime({
      env: { ProgramFiles: "C:\\Program Files" },
      registry: { "HKCU|SOFTWARE\\Zotero|": "11.0" },
      shell: (commandLine, style) => recorded.push([commandLine, style]),
    });
    try {
      Object.defineProperty(globalThis, "Shell", {
        configurable: true,
        writable: true,
        value: runtime.shell(),
      });
      Object.defineProperty(globalThis, "ffi", {
        configurable: true,
        writable: true,
        value: runtime.ffi(),
      });
      Object.defineProperty(globalThis, "FFI", {
        configurable: true,
        writable: true,
        value: runtime.FFI(),
      });
      const host = createJsaHost();
      host.launch('"C:\\Zotero\\zotero.exe" -silent');
      assert.deepEqual(recorded, [['"C:\\Zotero\\zotero.exe" -silent', 1]]);
      assert.equal(host.getEnv("ProgramFiles"), "C:\\Program Files");
      assert.equal(host.readRegistryString({ hive: "HKCU", subkey: "SOFTWARE\\Zotero" }), "11.0");
    } finally {
      for (const key of Object.keys(previous)) {
        const descriptor = previous[key];
        if (descriptor) {
          Object.defineProperty(globalThis, key, descriptor);
        } else {
          delete globalThis[key];
        }
      }
    }
  });
});

describe("createJsaHost - fileExists", () => {
  it("uses FileSystem.stat(...).isFile() and ignores directories", () => {
    const { runtime } = createRuntime({
      fileSystem: {
        stat: (filePath) => {
          if (filePath === "C:\\missing") {
            return undefined;
          }
          return { isFile: () => filePath === "C:\\file.exe" };
        },
      },
    });
    const host = createJsaHost(runtime);
    assert.equal(host.fileExists("C:\\file.exe"), true);
    assert.equal(host.fileExists("C:\\directory"), false);
    assert.equal(host.fileExists("C:\\missing"), false);
  });

  it("falls back to existsSync when stat metadata is unavailable", () => {
    const { runtime } = createRuntime({
      fileSystem: {
        stat: () => ({}),
        existsSync: (filePath) => filePath === "C:\\file.exe",
      },
    });
    assert.equal(createJsaHost(runtime).fileExists("C:\\file.exe"), true);
    assert.equal(createJsaHost(runtime).fileExists("C:\\other.exe"), false);
  });

  it("returns false for missing FileSystem, invalid paths, and host exceptions", () => {
    assert.equal(createJsaHost(createRuntime().runtime).fileExists("C:\\file.exe"), false);
    const throwing = createRuntime({
      fileSystem: {
        stat() {
          throw new Error("stat failed");
        },
      },
    });
    const host = createJsaHost(throwing.runtime);
    assert.equal(host.fileExists("C:\\file.exe"), false);
    assert.equal(host.fileExists(""), false);
    assert.equal(host.fileExists(/** @type {any} */ (null)), false);
    const empty = createJsaHost(createRuntime({ fileSystem: {} }).runtime);
    assert.equal(empty.fileExists("C:\\file.exe"), false);
  });
});

describe("createJsaHost - getEnv via lazy ffi", () => {
  it("decodes UTF-16 environment values and caches the kernel32 library", () => {
    const { runtime, calls } = createRuntime({
      env: { ProgramFiles: "C:\\Program Files", 中文变量: "值" },
    });
    const host = createJsaHost(runtime);
    assert.equal(host.getEnv("ProgramFiles"), "C:\\Program Files");
    assert.equal(host.getEnv("中文变量"), "值");
    assert.equal(host.getEnv("MISSING"), null);
    assert.equal(calls.loads.length, 1);
    assert.equal(calls.loads[0].name, "kernel32");
    assert.deepEqual(calls.loads[0].declarations, {
      GetEnvironmentVariableW: {
        returnType: "uint32",
        parameters: ["u16string", "pointer", "uint32"],
      },
    });
    assert.equal(calls.env[0].size, 32768);
  });

  it("returns null for empty names, oversized values, and unavailable ffi", () => {
    const tooLong = "a".repeat(32768);
    const { runtime } = createRuntime({ env: { TOO_LONG: tooLong } });
    const host = createJsaHost(runtime);
    assert.equal(host.getEnv(""), null);
    assert.equal(host.getEnv(/** @type {any} */ (42)), null);
    assert.equal(host.getEnv("TOO_LONG"), null);

    const noFfi = createRuntime({ ffi: null });
    assert.equal(createJsaHost(noFfi.runtime).getEnv("ProgramFiles"), null);
    const noLoadLibrary = createRuntime({ ffi: {} });
    assert.equal(createJsaHost(noLoadLibrary.runtime).getEnv("ProgramFiles"), null);
  });

  it("returns null when a positive-length environment value decodes to an empty string", () => {
    const { runtime } = createRuntime({ env: { LEADING_NUL: "\u0000rest" } });
    assert.equal(createJsaHost(runtime).getEnv("LEADING_NUL"), null);
  });

  it("returns null after a denied library load and caches the failure", () => {
    const { runtime, calls } = createRuntime({ failLibrary: "kernel32", env: { A: "B" } });
    const host = createJsaHost(runtime);
    assert.equal(host.getEnv("A"), null);
    assert.equal(host.getEnv("A"), null);
    assert.equal(calls.loads.length, 1);

    const nullLoad = createRuntime({ ffi: { LoadLibrary: () => null } });
    assert.equal(createJsaHost(nullLoad.runtime).getEnv("A"), null);

    const throwingCall = createRuntime({
      ffi: {
        LoadLibrary: () => ({
          GetEnvironmentVariableW() {
            throw new Error("native failure");
          },
        }),
      },
    });
    assert.equal(createJsaHost(throwingCall.runtime).getEnv("A"), null);
  });
});

describe("createJsaHost - readRegistryString via lazy ffi", () => {
  const SUBKEY = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\zotero.exe";

  it("reads HKCU/HKLM values with the requested registry view flags", () => {
    const { runtime, calls } = createRuntime({
      registry: {
        [`HKLM|${SUBKEY}|`]: "C:\\Program Files\\Zotero\\zotero.exe",
        [`HKCU|${SUBKEY}|Path`]: "C:\\User Zotero",
      },
    });
    const host = createJsaHost(runtime);
    assert.equal(
      host.readRegistryString({ hive: "HKLM", view: "view64", subkey: SUBKEY, value: "" }),
      "C:\\Program Files\\Zotero\\zotero.exe",
    );
    assert.equal(
      host.readRegistryString({ hive: "HKCU", subkey: SUBKEY, value: "Path" }),
      "C:\\User Zotero",
    );
    assert.equal(calls.loads.length, 1);
    assert.equal(calls.loads[0].name, "advapi32");
    assert.equal(calls.bufferType, 1);
    assert.deepEqual(calls.registry[0], {
      hkey: 0x80000002,
      subkey: SUBKEY,
      valueName: "",
      flags: 2 | 0x00010000,
      typePointer: null,
    });
    assert.deepEqual(calls.registry[1], {
      hkey: 0x80000001,
      subkey: SUBKEY,
      valueName: "Path",
      flags: 2,
      typePointer: null,
    });
    assert.deepEqual(calls.bigIntToPointer, [0x80000002, 0x80000001]);
  });

  it("supports view32 and treats unknown views as the default view", () => {
    const { runtime, calls } = createRuntime({ registry: { [`HKLM|${SUBKEY}|`]: "x" } });
    const host = createJsaHost(runtime);
    assert.equal(host.readRegistryString({ hive: "HKLM", view: "view32", subkey: SUBKEY }), "x");
    assert.equal(host.readRegistryString({ hive: "HKLM", view: "bogus", subkey: SUBKEY }), "x");
    assert.equal(calls.registry[0].flags, 2 | 0x00020000);
    assert.equal(calls.registry[1].flags, 2);
  });

  it("handles missing, empty, and failing registry values", () => {
    const { runtime } = createRuntime({
      registry: { [`HKCU|${SUBKEY}|EMPTY`]: "" },
    });
    const host = createJsaHost(runtime);
    assert.equal(host.readRegistryString({ hive: "HKCU", subkey: SUBKEY, value: "MISSING" }), null);
    assert.equal(host.readRegistryString({ hive: "HKCU", subkey: SUBKEY, value: "EMPTY" }), null);

    const { runtime: failingRuntime } = createRuntime({
      registry: { [`HKCU|${SUBKEY}|FAIL`]: "value" },
      registryStatus: () => 5,
    });
    assert.equal(
      createJsaHost(failingRuntime).readRegistryString({
        hive: "HKCU",
        subkey: SUBKEY,
        value: "FAIL",
      }),
      null,
    );

    const { runtime: zeroBytesRuntime } = createRuntime({
      registry: { [`HKCU|${SUBKEY}|ZERO`]: "value" },
      registryStatus: (_request, sizeBuffer) => {
        sizeBuffer.write(0);
        return 0;
      },
    });
    assert.equal(
      createJsaHost(zeroBytesRuntime).readRegistryString({
        hive: "HKCU",
        subkey: SUBKEY,
        value: "ZERO",
      }),
      null,
    );
  });

  it("rejects malformed requests before loading native libraries", () => {
    const { runtime, calls } = createRuntime();
    const host = createJsaHost(runtime);
    for (const request of [
      null,
      undefined,
      "request",
      {},
      { hive: "HKCR", subkey: SUBKEY },
      { hive: "constructor", subkey: SUBKEY },
      { hive: "HKLM", subkey: "" },
      { hive: "HKLM", subkey: 42 },
    ]) {
      assert.equal(host.readRegistryString(/** @type {any} */ (request)), null);
    }
    assert.equal(calls.loads.length, 0);
  });

  it("returns null when ffi or FFI is unavailable or the library load is denied", () => {
    const request = { hive: "HKLM", subkey: SUBKEY, value: "" };
    for (const options of [
      { ffi: null },
      { FFI: null },
      { FFI: {} },
      { ffi: {} },
      { ffi: { Buffer: () => {} } },
    ]) {
      const { runtime } = createRuntime(options);
      assert.equal(createJsaHost(runtime).readRegistryString(request), null);
    }

    const denied = createRuntime({
      failLibrary: "advapi32",
      registry: { [`HKLM|${SUBKEY}|`]: "x" },
    });
    const host = createJsaHost(denied.runtime);
    assert.equal(host.readRegistryString(request), null);
    assert.equal(host.readRegistryString(request), null);
    assert.equal(denied.calls.loads.length, 1);
  });

  it("returns null when RegGetValueW is unavailable or throws", () => {
    const failingFfi = {
      LoadLibrary: () => null,
      Buffer: () => {
        throw new Error("should not be reached");
      },
    };
    const { runtime } = createRuntime({ ffi: failingFfi });
    assert.equal(createJsaHost(runtime).readRegistryString({ hive: "HKLM", subkey: SUBKEY }), null);

    const throwingFfi = {
      LoadLibrary: () => ({
        RegGetValueW: () => {
          throw new Error("native failure");
        },
      }),
      Buffer: () => {
        throw new Error("buffer failure");
      },
    };
    const { runtime: throwingRuntime } = createRuntime({ ffi: throwingFfi });
    assert.equal(
      createJsaHost(throwingRuntime).readRegistryString({ hive: "HKLM", subkey: SUBKEY }),
      null,
    );

    class FakeBuffer {
      write() {}
      read() {
        return 0;
      }
      ref() {
        return this;
      }
    }
    const throwingCallFfi = {
      LoadLibrary: () => ({
        RegGetValueW: () => {
          throw new Error("native call failure");
        },
      }),
      Buffer: () => FakeBuffer,
    };
    const { runtime: throwingCallRuntime } = createRuntime({ ffi: throwingCallFfi });
    assert.equal(
      createJsaHost(throwingCallRuntime).readRegistryString({ hive: "HKLM", subkey: SUBKEY }),
      null,
    );
  });
});
