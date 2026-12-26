#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyDotm } from "./lib/verify-dotm.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

try {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: npm run verify -- [path-to-dotm]");
    process.exit(0);
  }
  if (args.length > 1 || args.some((argument) => argument.startsWith("--"))) {
    throw new Error("Usage: npm run verify -- [path-to-dotm]");
  }
  const targetPath = args[0]
    ? path.resolve(process.cwd(), args[0])
    : path.join(rootDir, "dist", "ZotWisp.dotm");
  const packageJson = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
  const bytes = await fs.readFile(targetPath);
  const report = verifyDotm(bytes, { expectedVersion: packageJson.version });
  console.log(
    `Verified ${path.relative(rootDir, targetPath)} (v${report.version}, ${report.entries.length} parts, sha256 ${report.sha256})`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
