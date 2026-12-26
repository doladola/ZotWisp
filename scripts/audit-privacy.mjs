#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scanTextForPrivacy } from "./lib/privacy-audit.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignoredExtensions = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".ico",
  ".woff",
  ".woff2",
  ".zip",
  ".dotm",
  ".docx",
  ".pdf",
]);
const ignoredNames = new Set(["package-lock.json"]);

/**
 * @returns {string[]}
 */
function listFiles() {
  try {
    const output = execFileSync(
      "git",
      ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
      {
        cwd: rootDir,
        encoding: "utf8",
      },
    );
    return output.split("\0").filter((entry) => entry.length > 0);
  } catch (error) {
    throw new Error(
      `Could not list tracked files with git ls-files: ${error instanceof Error ? error.message : error}`,
      { cause: error },
    );
  }
}

let failures = 0;
let scanned = 0;
try {
  const files = listFiles();
  for (const relativePath of files) {
    if (ignoredNames.has(path.basename(relativePath))) {
      continue;
    }
    if (ignoredExtensions.has(path.extname(relativePath).toLowerCase())) {
      continue;
    }
    const absolutePath = path.join(rootDir, relativePath);
    let buffer;
    try {
      buffer = fs.readFileSync(absolutePath);
    } catch {
      continue;
    }
    if (buffer.includes(0)) {
      continue;
    }
    scanned += 1;
    const findings = scanTextForPrivacy(buffer.toString("utf8"));
    for (const finding of findings) {
      failures += 1;
      console.error(`${relativePath}:${finding.line} [${finding.rule}] ${finding.description}`);
    }
  }
  console.log(`Privacy audit scanned ${scanned} tracked text files; ${failures} finding(s).`);
  if (failures > 0) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
