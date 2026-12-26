#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDotm } from "./lib/build-dotm.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @param {string[]} args
 */
function parseArgs(args) {
  let outputPath = path.join(rootDir, "dist", "ZotWisp.dotm");
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--out") {
      const value = args[index + 1];
      if (!value) {
        throw new Error("--out requires a path");
      }
      outputPath = path.resolve(process.cwd(), value);
      index += 1;
    } else if (argument === "--help" || argument === "-h") {
      console.log("Usage: npm run build -- [--out <path>]");
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  return { outputPath };
}

try {
  const { outputPath } = parseArgs(process.argv.slice(2));
  const result = await buildDotm({ rootDir, outputPath });
  console.log(
    `Built ${path.relative(rootDir, outputPath)} (v${result.version}, ${result.buffer.length} bytes, ${result.entries.length} parts, sha256 ${result.sha256})`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
