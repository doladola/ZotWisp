// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { RIBBON_CONFIG } from "../../src/ribbon/ribbon.config.mjs";
import { bundleMacro } from "./macro-bundle.mjs";
import { generateCustomUi } from "./ribbon.mjs";
import { generateJdeData } from "./jdedata.mjs";
import { createZip } from "./zip.mjs";
import { verifyDotm } from "./verify-dotm.mjs";

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const RESERVED_PARTS = new Set(["word/JDEData.bin", "customUI/customUI.xml"]);

/**
 * @param {string} directory
 * @param {string} [relativeDirectory]
 * @returns {Promise<string[]>}
 */
async function walkFiles(directory, relativeDirectory = "") {
  const currentDirectory = relativeDirectory ? path.join(directory, relativeDirectory) : directory;
  const entries = await fs.readdir(currentDirectory, { withFileTypes: true });
  /** @type {string[]} */
  const files = [];
  for (const entry of entries) {
    const relativePath = relativeDirectory
      ? path.posix.join(relativeDirectory, entry.name)
      : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(directory, relativePath)));
    } else if (entry.isFile()) {
      files.push(relativePath);
    } else {
      throw new Error(`Unsupported template entry: ${relativePath}`);
    }
  }
  return files;
}

/**
 * @param {string} rootDir
 * @param {string} version
 * @returns {Promise<Map<string, string>>}
 */
export async function collectTemplateParts(rootDir, version) {
  const templateDir = path.join(rootDir, "src", "template");
  const relativeFiles = await walkFiles(templateDir);
  relativeFiles.sort();
  /** @type {Map<string, string>} */
  const parts = new Map();
  for (const relativePath of relativeFiles) {
    if (RESERVED_PARTS.has(relativePath)) {
      throw new Error(`Template source must not contain generated part ${relativePath}`);
    }
    const raw = await fs.readFile(path.join(templateDir, ...relativePath.split("/")), "utf8");
    const content = raw.replace(/\r\n/g, "\n").split("{{VERSION}}").join(version);
    parts.set(relativePath, content);
  }
  return parts;
}

/**
 * @param {Map<string, string>} parts
 * @returns {{ name: string, data: string }[]}
 */
function orderedEntries(parts) {
  const names = [...parts.keys()];
  const contentType = "[Content_Types].xml";
  const orderedNames = [];
  if (parts.has(contentType)) {
    orderedNames.push(contentType);
  }
  for (const name of names.filter((item) => item !== contentType).sort()) {
    orderedNames.push(name);
  }
  return orderedNames.map((name) => ({ name, data: parts.get(name) ?? "" }));
}

/**
 * Build the deterministic ZotWisp.dotm artifact in memory and optionally write it.
 *
 * @param {{ rootDir?: string, version?: string, outputPath?: string }} [options]
 * @returns {Promise<{ buffer: Buffer, sha256: string, version: string, entries: string[], macroSource: string }>}
 */
export async function buildDotm(options = {}) {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const packageJsonText = await fs.readFile(path.join(rootDir, "package.json"), "utf8");
  const packageJson = JSON.parse(packageJsonText);
  const version = options.version ?? packageJson.version;
  if (typeof version !== "string" || !VERSION_PATTERN.test(version)) {
    throw new Error(`Invalid package version: ${String(version)}`);
  }

  const macroSource = await bundleMacro({ rootDir, version });
  const customUi = generateCustomUi(RIBBON_CONFIG);
  const jdeData = generateJdeData({ source: macroSource });
  const parts = await collectTemplateParts(rootDir, version);
  parts.set("customUI/customUI.xml", customUi);
  parts.set("word/JDEData.bin", jdeData);

  const zipBuffer = createZip(orderedEntries(parts));
  verifyDotm(zipBuffer, { expectedVersion: version });

  if (options.outputPath) {
    const outputPath = path.resolve(options.outputPath);
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, zipBuffer);
  }

  return {
    buffer: zipBuffer,
    sha256: createHash("sha256").update(zipBuffer).digest("hex"),
    version,
    entries: [...parts.keys()].sort(),
    macroSource,
  };
}
