// SPDX-License-Identifier: GPL-3.0-or-later
import fs from "node:fs/promises";
import path from "node:path";

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * @param {string} version
 * @returns {RegExp}
 */
function changelogHeadingPattern(version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^## \\[${escaped}\\]`, "m");
}

/**
 * Bump package.json and package-lock.json to the requested version.
 * Requires a matching `## [version]` section to already exist in CHANGELOG.md.
 *
 * @param {{ rootDir?: string, version: string }} options
 */
export async function prepareRelease(options) {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const version = options.version;
  if (typeof version !== "string" || !VERSION_PATTERN.test(version)) {
    throw new Error(`Invalid semantic version: ${String(version)}`);
  }

  const changelogPath = path.join(rootDir, "CHANGELOG.md");
  const changelog = await fs.readFile(changelogPath, "utf8");
  if (!changelogHeadingPattern(version).test(changelog)) {
    throw new Error(`CHANGELOG.md is missing a "## [${version}]" section`);
  }

  const packageJsonPath = path.join(rootDir, "package.json");
  const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf8"));
  packageJson.version = version;
  await fs.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n", "utf8");

  const packageLockPath = path.join(rootDir, "package-lock.json");
  /** @type {string[]} */
  const updated = [packageJsonPath];
  try {
    const packageLock = JSON.parse(await fs.readFile(packageLockPath, "utf8"));
    packageLock.version = version;
    if (packageLock.packages && packageLock.packages[""]) {
      packageLock.packages[""].version = version;
    }
    await fs.writeFile(packageLockPath, JSON.stringify(packageLock, null, 2) + "\n", "utf8");
    updated.push(packageLockPath);
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) {
      throw error;
    }
  }

  return { version, updated };
}
