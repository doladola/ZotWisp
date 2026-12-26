// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * In-memory locator host used by unit tests.
 *
 * @param {{
 *   files?: string[],
 *   env?: Record<string, string | Error | null | undefined>,
 *   registry?: Record<string, string | Error | null | undefined>,
 *   fileExists?: (path: string) => boolean,
 *   calls?: { fileExists: string[], getEnv: string[], registry: string[] },
 * }} [options]
 */
export function createFakeLocatorHost(options = {}) {
  const calls = options.calls ?? { fileExists: [], getEnv: [], registry: [] };
  const files = new Set((options.files ?? []).map((filePath) => filePath.toLowerCase()));
  const env = options.env ?? {};
  const registry = options.registry ?? {};

  const host = {
    fileExists(filePath) {
      calls.fileExists.push(filePath);
      if (options.fileExists) {
        return options.fileExists(filePath);
      }
      return files.has(filePath.toLowerCase());
    },
    getEnv(name) {
      calls.getEnv.push(name);
      if (Object.prototype.hasOwnProperty.call(env, name)) {
        const value = env[name];
        if (value instanceof Error) {
          throw value;
        }
        return value ?? null;
      }
      return null;
    },
    readRegistryString(request) {
      const key = `${request.hive}|${request.view ?? "default"}|${request.subkey}|${request.value ?? ""}`;
      calls.registry.push(key);
      if (Object.prototype.hasOwnProperty.call(registry, key)) {
        const value = registry[key];
        if (value instanceof Error) {
          throw value;
        }
        return value ?? null;
      }
      return null;
    },
  };

  return { host, calls };
}

/**
 * @param {string} hive
 * @param {string} view
 * @param {string} subkey
 * @param {string} value
 */
export function registryKey(hive, view, subkey, value = "") {
  return `${hive}|${view}|${subkey}|${value}`;
}
