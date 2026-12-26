// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import { parse as parseJavaScript } from "acorn";
import { buildDotm } from "../../scripts/lib/build-dotm.mjs";
import { REQUIRED_PARTS, verifyDotm } from "../../scripts/lib/verify-dotm.mjs";
import { findForbiddenMacroContent } from "../../scripts/lib/policy.mjs";
import { loadParts, textPart } from "../helpers/dotm-fixture.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let packageVersion = "";
let baseResult;

/** @type {string[]} */
const tempDirectories = [];

before(async () => {
  const packageJson = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
  packageVersion = packageJson.version;
  baseResult = await buildDotm({ rootDir });
});

after(async () => {
  for (const directory of tempDirectories) {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

async function makeTempDir() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "zotwisp-test-"));
  tempDirectories.push(directory);
  return directory;
}

describe("buildDotm", () => {
  it("builds a verified artifact with the exact expected parts and metadata", () => {
    assert.equal(baseResult.version, packageVersion);
    assert.equal(baseResult.buffer.subarray(0, 2).toString("latin1"), "PK");
    assert.equal(baseResult.sha256, createHash("sha256").update(baseResult.buffer).digest("hex"));
    assert.deepEqual(baseResult.entries, [...REQUIRED_PARTS].sort());
    const report = verifyDotm(baseResult.buffer, { expectedVersion: packageVersion });
    assert.equal(report.ok, true);
    assert.equal(report.version, packageVersion);
    assert.equal(report.sha256, baseResult.sha256);
    assert.deepEqual(report.entries, [...REQUIRED_PARTS].sort());
  });

  it("is byte-for-byte reproducible across builds", async () => {
    const second = await buildDotm({ rootDir });
    assert.equal(second.sha256, baseResult.sha256);
    assert.deepEqual(second.buffer, baseResult.buffer);
  });

  it("produces readable macro source with top-level function declarations only", () => {
    const ast = parseJavaScript(baseResult.macroSource, {
      ecmaVersion: 5,
      sourceType: "script",
    });
    assert.ok(ast.body.length >= 3);
    for (const node of ast.body) {
      assert.equal(node.type, "FunctionDeclaration");
    }
    const names = ast.body.map((node) => node.id.name);
    assert.deepEqual(names, ["__zotwispLoad", "ZotWispOnAction", "rxIRibbonUI_onLoad"]);
    assert.equal(baseResult.macroSource.includes(`/*! ZotWisp v${packageVersion} |`), true);
    assert.deepEqual(findForbiddenMacroContent(baseResult.macroSource), []);
    assert.equal(baseResult.macroSource.includes("eval("), false);
  });

  it("injects an explicit version into macro and package metadata", async () => {
    const version = "1.2.3-rc.1";
    const result = await buildDotm({ rootDir, version });
    assert.equal(result.version, version);
    const parts = loadParts(result.buffer);
    assert.match(
      textPart(parts, "docProps/core.xml"),
      /<dc:description>ZotWisp 1\.2\.3-rc\.1<\/dc:description>/,
    );
    assert.ok(result.macroSource.startsWith(`/*! ZotWisp v${version} |`));
    assert.equal(verifyDotm(result.buffer, { expectedVersion: version }).version, version);
    assert.throws(
      () => verifyDotm(result.buffer, { expectedVersion: packageVersion }),
      (error) => error instanceof Error && /does not match expected/.test(error.message),
    );
  });

  it("rejects invalid version strings", async () => {
    for (const version of ["", "1.0", "v1.0.0", "1.0.0 beta", "1.0.0-", "abc"]) {
      await assert.rejects(() => buildDotm({ rootDir, version }), /Invalid package version/);
    }
  });

  it("writes an output file that verifies independently", async () => {
    const directory = await makeTempDir();
    const outputPath = path.join(directory, "nested", "ZotWisp.dotm");
    const result = await buildDotm({ rootDir, outputPath });
    const written = await fs.readFile(outputPath);
    assert.deepEqual(written, result.buffer);
    const report = verifyDotm(written, { expectedVersion: packageVersion });
    assert.equal(report.sha256, result.sha256);
  });
});

describe("CLI scripts", () => {
  it("builds and verifies through scripts/build.mjs and scripts/verify.mjs", async () => {
    const directory = await makeTempDir();
    const outputPath = path.join(directory, "cli.ZotWisp.dotm");
    const buildOutput = execFileSync(
      process.execPath,
      [path.join(rootDir, "scripts", "build.mjs"), "--out", outputPath],
      { cwd: rootDir, encoding: "utf8" },
    );
    assert.match(buildOutput, /Built .*v\d+\.\d+\.\d+/);
    assert.match(buildOutput, /sha256 [0-9a-f]{64}/);
    const verifyOutput = execFileSync(
      process.execPath,
      [path.join(rootDir, "scripts", "verify.mjs"), outputPath],
      { cwd: rootDir, encoding: "utf8" },
    );
    assert.match(verifyOutput, /Verified .*12 parts, sha256 [0-9a-f]{64}/);
  });

  it("returns a non-zero exit code for invalid CLI input", () => {
    const badBuild = spawnSync(
      process.execPath,
      [path.join(rootDir, "scripts", "build.mjs"), "--unknown"],
      { cwd: rootDir, encoding: "utf8" },
    );
    assert.notEqual(badBuild.status, 0);
    assert.match(badBuild.stderr, /Unknown argument/);

    const missingOut = spawnSync(
      process.execPath,
      [path.join(rootDir, "scripts", "build.mjs"), "--out"],
      { cwd: rootDir, encoding: "utf8" },
    );
    assert.notEqual(missingOut.status, 0);
    assert.match(missingOut.stderr, /requires a path/);

    const badVerify = spawnSync(
      process.execPath,
      [path.join(rootDir, "scripts", "verify.mjs"), "does-not-exist.dotm"],
      { cwd: rootDir, encoding: "utf8" },
    );
    assert.notEqual(badVerify.status, 0);
    assert.ok(badVerify.stderr.length > 0);
  });
});
