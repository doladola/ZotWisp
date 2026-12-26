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

var SHELL_WINDOW_STYLE = 1;
var ENV_BUFFER_CHARS = 32768;
var REGISTRY_BUFFER_CHARS = 16384;
var RRF_RT_REG_SZ = 0x00000002;
var VIEW_FLAGS = Object.freeze({
  default: 0,
  view64: 0x00010000,
  view32: 0x00020000,
});
var HIVE_HANDLES = Object.freeze({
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
    application: function () {
      return typeof Application !== "undefined" ? Application : null;
    },
    shell: function () {
      return typeof Shell === "function" ? Shell : null;
    },
    alert: function () {
      return typeof alert === "function" ? alert : null;
    },
    fileSystem: function () {
      return typeof FileSystem !== "undefined" ? FileSystem : null;
    },
    ffi: function () {
      return typeof ffi !== "undefined" ? ffi : null;
    },
    FFI: function () {
      return typeof FFI !== "undefined" ? FFI : null;
    },
  };
}

/**
 * @param {Partial<JsaRuntime>} [overrides]
 * @returns {JsaRuntime}
 */
function resolveRuntime(overrides) {
  var base = globalRuntime();
  var source = overrides || {};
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
  var result = "";
  var limit = Math.min(count, buffer.length);
  for (var index = 0; index < limit; index += 1) {
    var code = buffer[index];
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
  var runtime = resolveRuntime(runtimeOverrides);

  /** @type {any} */
  var kernel32 = null;
  var kernel32Unavailable = false;
  /** @type {any} */
  var advapi32 = null;
  var advapi32Unavailable = false;
  /** @type {any} */
  var sizeBufferType = null;

  /**
   * @returns {any}
   */
  function loadKernel32() {
    if (kernel32 || kernel32Unavailable) {
      return kernel32;
    }
    try {
      var api = runtime.ffi();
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
    } catch (_error) {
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
      var api = runtime.ffi();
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
    } catch (_error) {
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
      var fileSystem = runtime.fileSystem();
      if (!fileSystem) {
        return false;
      }
      if (typeof fileSystem.stat === "function") {
        var stats = fileSystem.stat(path);
        if (stats && typeof stats.isFile === "function") {
          return stats.isFile() === true;
        }
      }
      if (typeof fileSystem.existsSync === "function") {
        return fileSystem.existsSync(path) === true;
      }
    } catch (_error) {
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
    var lib = loadKernel32();
    if (!lib) {
      return null;
    }
    try {
      var buffer = new Uint16Array(ENV_BUFFER_CHARS);
      var length = Number(lib.GetEnvironmentVariableW(name, buffer.buffer, ENV_BUFFER_CHARS));
      if (!(length > 0) || length >= ENV_BUFFER_CHARS) {
        return null;
      }
      var value = decodeUtf16(buffer, length);
      return value.length > 0 ? value : null;
    } catch (_error) {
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
    var hive = request.hive;
    if (typeof hive !== "string" || !Object.prototype.hasOwnProperty.call(HIVE_HANDLES, hive)) {
      return null;
    }
    var subkey = request.subkey;
    if (typeof subkey !== "string" || subkey.length === 0) {
      return null;
    }
    var valueName = typeof request.value === "string" ? request.value : "";
    var view = typeof request.view === "string" ? request.view : "default";
    var viewFlag = Object.prototype.hasOwnProperty.call(VIEW_FLAGS, view) ? VIEW_FLAGS[view] : 0;

    var ffiApi = runtime.ffi();
    var ffiLow = runtime.FFI();
    if (
      !ffiApi ||
      !ffiLow ||
      typeof ffiLow.BigIntToPointer !== "function" ||
      typeof ffiApi.Buffer !== "function"
    ) {
      return null;
    }
    var lib = loadAdvapi32();
    if (!lib) {
      return null;
    }
    try {
      if (!sizeBufferType) {
        sizeBufferType = ffiApi.Buffer("uint32");
      }
      var hkey = ffiLow.BigIntToPointer(HIVE_HANDLES[hive]);
      var data = new Uint16Array(REGISTRY_BUFFER_CHARS);
      var size = new sizeBufferType();
      size.write(data.byteLength);
      var flags = RRF_RT_REG_SZ | viewFlag;
      var status = lib.RegGetValueW(hkey, subkey, valueName, flags, null, data.buffer, size.ref());
      if (status !== 0) {
        return null;
      }
      var bytes = Number(size.read());
      if (!(bytes > 0)) {
        return null;
      }
      var result = decodeUtf16(data, Math.floor(bytes / 2));
      return result.length > 0 ? result : null;
    } catch (_error) {
      return null;
    }
  }

  return {
    /**
     * @returns {{ Path: string, Name: string } | null}
     */
    getActiveDocument: function () {
      var application = runtime.application();
      if (!application) {
        return null;
      }
      var document = application.ActiveDocument;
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
    notifyUser: function (message) {
      var alertFunction = runtime.alert();
      if (typeof alertFunction !== "function") {
        throw new Error("WPS alert function is unavailable");
      }
      alertFunction(message);
    },

    /**
     * @param {string} commandLine
     */
    launch: function (commandLine) {
      var shellFunction = runtime.shell();
      if (typeof shellFunction !== "function") {
        throw new Error("WPS Shell function is unavailable");
      }
      shellFunction(commandLine, SHELL_WINDOW_STYLE);
    },

    fileExists: fileExists,
    getEnv: getEnv,
    readRegistryString: readRegistryString,
  };
}
