#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepareRelease } from "./lib/prepare-release.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @param {string[]} args
 * @returns {string}
 */
function parseVersionArgument(args) {
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    console.log("Usage: npm run release:prepare -- <version>");
    process.exit(0);
  }
  if (args[0] === "--version") {
    if (!args[1] || args.length > 2) {
      throw new Error("Usage: npm run release:prepare -- --version <version>");
    }
    return args[1];
  }
  if (args.length === 1 && !args[0].startsWith("--")) {
    return args[0];
  }
  throw new Error(`Unknown arguments: ${args.join(" ")}`);
}

try {
  const version = parseVersionArgument(process.argv.slice(2));
  const result = await prepareRelease({ rootDir, version });
  console.log(`Prepared release v${result.version}; updated:`);
  for (const file of result.updated) {
    console.log(`  - ${path.relative(rootDir, file)}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
