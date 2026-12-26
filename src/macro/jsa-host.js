// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Thin adapter between the pure controller and the WPS JSA host.
 *
 * The gated host API used here was verified in WPS Writer 12.1:
 * - Application.ActiveDocument (Path, Name)
 * - Shell(commandLine, 1)
 * - alert(message)
 * - FileSystem.stat(path).isFile() / FileSystem.existsSync(path)
 * - ffi.LoadLibrary / FFI.BigIntToPointer for optional registry/env fallback
 */

const SHELL_WINDOW_STYLE = 1;
const ENV_BUFFER_CHARS = 32768;
const REGISTRY_BUFFER_CHARS = 16384;
const RRF_RT_REG_SZ = 0x00000002;
const VIEW_FLAGS = Object.freeze({
  default: 0,
  view64: 0x00010000,
  view32: 0x00020000,
});
const HIVE_HANDLES = Object.freeze({
  HKCU: 0x80000001,
  HKLM: 0x80000002,
});

/**
 * @typedef {Object} JsaRuntime
 * @property {() => any} application
 * @property {() => any} shell
 * @property {() => any} alert
 * @property {() => any} fileSystem
 * @property {() => any} ffi
 * @property {() => any} FFI
 */

/**
 * @returns {JsaRuntime}
 */
function globalRuntime() {
  return {
    application: () => (typeof Application !== "undefined" ? Application : null),
    shell: () => (typeof Shell === "function" ? Shell : null),
    alert: () => (typeof alert === "function" ? alert : null),
    fileSystem: () => (typeof FileSystem !== "undefined" ? FileSystem : null),
    ffi: () => (typeof ffi !== "undefined" ? ffi : null),
    FFI: () => (typeof FFI !== "undefined" ? FFI : null),
  };
}

/**
 * @param {Partial<JsaRuntime>} [overrides]
 * @returns {JsaRuntime}
 */
function resolveRuntime(overrides) {
  const base = globalRuntime();
  const source = overrides || {};
  return {
    application: typeof source.application === "function" ? source.application : base.application,
    shell: typeof source.shell === "function" ? source.shell : base.shell,
    alert: typeof source.alert === "function" ? source.alert : base.alert,
    fileSystem: typeof source.fileSystem === "function" ? source.fileSystem : base.fileSystem,
    ffi: typeof source.ffi === "function" ? source.ffi : base.ffi,
    FFI: typeof source.FFI === "function" ? source.FFI : base.FFI,
  };
}

/**
 * @param {Uint16Array} buffer
 * @param {number} count
 * @returns {string}
 */
function decodeUtf16(buffer, count) {
  let result = "";
  const limit = Math.min(count, buffer.length);
  for (let index = 0; index < limit; index += 1) {
    const code = buffer[index];
    if (code === 0) {
      break;
    }
    result += String.fromCharCode(code);
  }
  return result;
}

/**
 * @param {Partial<JsaRuntime>} [runtimeOverrides]
 * @returns {import("./controller.js").ControllerHost}
 */
export function createJsaHost(runtimeOverrides) {
  const runtime = resolveRuntime(runtimeOverrides);

  /** @type {any} */
  let kernel32 = null;
  let kernel32Unavailable = false;
  /** @type {any} */
  let advapi32 = null;
  let advapi32Unavailable = false;
  /** @type {any} */
  let sizeBufferType = null;

  /**
   * @returns {any}
   */
  function loadKernel32() {
    if (kernel32 || kernel32Unavailable) {
      return kernel32;
    }
    try {
      const api = runtime.ffi();
      if (!api || typeof api.LoadLibrary !== "function") {
        kernel32Unavailable = true;
        return null;
      }
      kernel32 = api.LoadLibrary("kernel32", {
        GetEnvironmentVariableW: {
          returnType: "uint32",
          parameters: ["u16string", "pointer", "uint32"],
        },
      });
      if (!kernel32) {
        kernel32Unavailable = true;
      }
      return kernel32;
    } catch {
      kernel32Unavailable = true;
      return null;
    }
  }

  /**
   * @returns {any}
   */
  function loadAdvapi32() {
    if (advapi32 || advapi32Unavailable) {
      return advapi32;
    }
    try {
      const api = runtime.ffi();
      if (!api || typeof api.LoadLibrary !== "function") {
        advapi32Unavailable = true;
        return null;
      }
      advapi32 = api.LoadLibrary("advapi32", {
        RegGetValueW: {
          returnType: "int32",
          parameters: [
            "pointer",
            "u16string",
            "u16string",
            "uint32",
            "pointer",
            "pointer",
            "pointer",
          ],
        },
      });
      if (!advapi32) {
        advapi32Unavailable = true;
      }
      return advapi32;
    } catch {
      advapi32Unavailable = true;
      return null;
    }
  }

  /**
   * @param {string} path
   * @returns {boolean}
   */
  function fileExists(path) {
    if (typeof path !== "string" || path.length === 0) {
      return false;
    }
    try {
      const fileSystem = runtime.fileSystem();
      if (!fileSystem) {
        return false;
      }
      if (typeof fileSystem.stat === "function") {
        const stats = fileSystem.stat(path);
        if (stats && typeof stats.isFile === "function") {
          return stats.isFile() === true;
        }
      }
      if (typeof fileSystem.existsSync === "function") {
        return fileSystem.existsSync(path) === true;
      }
    } catch {
      return false;
    }
    return false;
  }

  /**
   * @param {string} name
   * @returns {string | null}
   */
  function getEnv(name) {
    if (typeof name !== "string" || name.length === 0) {
      return null;
    }
    const lib = loadKernel32();
    if (!lib) {
      return null;
    }
    try {
      const buffer = new Uint16Array(ENV_BUFFER_CHARS);
      const length = Number(lib.GetEnvironmentVariableW(name, buffer.buffer, ENV_BUFFER_CHARS));
      if (!(length > 0) || length >= ENV_BUFFER_CHARS) {
        return null;
      }
      const value = decodeUtf16(buffer, length);
      return value.length > 0 ? value : null;
    } catch {
      return null;
    }
  }

  /**
   * @param {import("./locator.js").RegistryRequest} request
   * @returns {string | null}
   */
  function readRegistryString(request) {
    if (!request || typeof request !== "object") {
      return null;
    }
    const hive = request.hive;
    if (typeof hive !== "string" || !Object.prototype.hasOwnProperty.call(HIVE_HANDLES, hive)) {
      return null;
    }
    const subkey = request.subkey;
    if (typeof subkey !== "string" || subkey.length === 0) {
      return null;
    }
    const valueName = typeof request.value === "string" ? request.value : "";
    const view = typeof request.view === "string" ? request.view : "default";
    const viewFlag = Object.prototype.hasOwnProperty.call(VIEW_FLAGS, view) ? VIEW_FLAGS[view] : 0;

    const ffiApi = runtime.ffi();
    const ffiLow = runtime.FFI();
    if (
      !ffiApi ||
      !ffiLow ||
      typeof ffiLow.BigIntToPointer !== "function" ||
      typeof ffiApi.Buffer !== "function"
    ) {
      return null;
    }
    const lib = loadAdvapi32();
    if (!lib) {
      return null;
    }
    try {
      if (!sizeBufferType) {
        sizeBufferType = ffiApi.Buffer("uint32");
      }
      const hkey = ffiLow.BigIntToPointer(HIVE_HANDLES[hive]);
      const data = new Uint16Array(REGISTRY_BUFFER_CHARS);
      const size = new sizeBufferType();
      size.write(data.byteLength);
      const flags = RRF_RT_REG_SZ | viewFlag;
      const status = lib.RegGetValueW(
        hkey,
        subkey,
        valueName,
        flags,
        null,
        data.buffer,
        size.ref(),
      );
      if (status !== 0) {
        return null;
      }
      const bytes = Number(size.read());
      if (!(bytes > 0)) {
        return null;
      }
      const result = decodeUtf16(data, Math.floor(bytes / 2));
      return result.length > 0 ? result : null;
    } catch {
      return null;
    }
  }

  return {
    /**
     * @returns {{ Path: string, Name: string } | null}
     */
    getActiveDocument() {
      const application = runtime.application();
      if (!application) {
        return null;
      }
      const document = application.ActiveDocument;
      if (!document) {
        return null;
      }
      return {
        Path: typeof document.Path === "string" ? document.Path : "",
        Name: typeof document.Name === "string" ? document.Name : "",
      };
    },

    /**
     * @param {string} message
     */
    notifyUser(message) {
      const alertFunction = runtime.alert();
      if (typeof alertFunction !== "function") {
        throw new Error("WPS alert function is unavailable");
      }
      alertFunction(message);
    },

    /**
     * @param {string} commandLine
     */
    launch(commandLine) {
      const shellFunction = runtime.shell();
      if (typeof shellFunction !== "function") {
        throw new Error("WPS Shell function is unavailable");
      }
      shellFunction(commandLine, SHELL_WINDOW_STYLE);
    },

    fileExists,
    getEnv,
    readRegistryString,
  };
}
