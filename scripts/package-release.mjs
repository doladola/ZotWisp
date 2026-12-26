#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import path from "node:path";
import { fileURLToPath } from "node:url";
import { packageRelease } from "./lib/package-release.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

try {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: npm run package:release");
    process.exit(0);
  }
  if (args.length > 0) {
    throw new Error(`Unknown argument: ${args[0]}`);
  }
  const result = await packageRelease({ rootDir });
  console.log(
    `Packaged release v${result.version} in ${path.relative(rootDir, result.outputDir)}:`,
  );
  for (const file of result.files) {
    console.log(`  - ${file}`);
  }
  console.log(`dotm sha256: ${result.dotmSha256}`);
  console.log(`zip  sha256: ${result.zipSha256}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
