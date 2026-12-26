// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import { unzipSync } from "fflate";
import { buildDotm } from "../../scripts/lib/build-dotm.mjs";
import { packageRelease, sha256Hex } from "../../scripts/lib/package-release.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let built;
let packageVersion = "";

/** @type {string[]} */
const tempDirectories = [];

before(async () => {
  const packageJson = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
  packageVersion = packageJson.version;
  built = await buildDotm({ rootDir });
});

after(async () => {
  for (const directory of tempDirectories) {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

async function makeTempDir() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "zotwisp-package-"));
  tempDirectories.push(directory);
  return directory;
}

/**
 * @param {string} text
 * @returns {Map<string, string>}
 */
function parseChecksums(text) {
  const result = new Map();
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([0-9a-f]{64})\x20\x20(.+)$/.exec(line);
    assert.ok(match, `invalid checksum line: ${line}`);
    result.set(match[2], match[1]);
  }
  return result;
}

describe("packageRelease", () => {
  it("creates dotm, zip, SBOM, and checksums from a verified artifact", async () => {
    const outputDir = await makeTempDir();
    const result = await packageRelease({ rootDir, outputDir, dotmBuffer: built.buffer });
    assert.equal(result.version, packageVersion);
    assert.deepEqual(result.files, [
      "ZotWisp.dotm",
      `ZotWisp-${packageVersion}.zip`,
      `ZotWisp-${packageVersion}.cdx.json`,
      "SHA256SUMS.txt",
    ]);
    assert.equal(result.dotmSha256, built.sha256);

    const dotmOnDisk = await fs.readFile(path.join(outputDir, "ZotWisp.dotm"));
    assert.deepEqual(dotmOnDisk, built.buffer);

    const zipBytes = await fs.readFile(path.join(outputDir, `ZotWisp-${packageVersion}.zip`));
    assert.equal(sha256Hex(zipBytes), result.zipSha256);
    const entries = unzipSync(new Uint8Array(zipBytes));
    const names = Object.keys(entries).sort();
    assert.deepEqual(names, [
      "LICENSE",
      "README.md",
      "README.zh-CN.md",
      "SHA256SUMS.txt",
      "ZotWisp.dotm",
      "install.ps1",
      "uninstall.ps1",
    ]);
    assert.deepEqual(Buffer.from(entries["ZotWisp.dotm"]), built.buffer);
    const innerChecksums = parseChecksums(new TextDecoder().decode(entries["SHA256SUMS.txt"]));
    assert.equal(innerChecksums.get("ZotWisp.dotm"), built.sha256);
    for (const name of names.filter((item) => item !== "SHA256SUMS.txt")) {
      assert.equal(
        innerChecksums.get(name),
        sha256Hex(entries[name]),
        `inner checksum for ${name}`,
      );
    }

    const sbomText = await fs.readFile(
      path.join(outputDir, `ZotWisp-${packageVersion}.cdx.json`),
      "utf8",
    );
    const sbom = JSON.parse(sbomText);
    assert.equal(sbom.bomFormat, "CycloneDX");
    assert.equal(typeof sbom.specVersion, "string");

    const outerChecksums = parseChecksums(
      await fs.readFile(path.join(outputDir, "SHA256SUMS.txt"), "utf8"),
    );
    assert.equal(outerChecksums.size, 3);
    assert.equal(outerChecksums.get("ZotWisp.dotm"), built.sha256);
    assert.equal(outerChecksums.get(`ZotWisp-${packageVersion}.zip`), result.zipSha256);
    assert.equal(
      outerChecksums.get(`ZotWisp-${packageVersion}.cdx.json`),
      createHash("sha256").update(sbomText, "utf8").digest("hex"),
    );
  });

  it("is deterministic for the bundled zip across runs", async () => {
    const firstDir = await makeTempDir();
    const secondDir = await makeTempDir();
    await packageRelease({ rootDir, outputDir: firstDir, dotmBuffer: built.buffer });
    await packageRelease({ rootDir, outputDir: secondDir, dotmBuffer: built.buffer });
    const firstZip = await fs.readFile(path.join(firstDir, `ZotWisp-${packageVersion}.zip`));
    const secondZip = await fs.readFile(path.join(secondDir, `ZotWisp-${packageVersion}.zip`));
    assert.deepEqual(firstZip, secondZip);
  });

  it("rejects a tampered or missing dotm artifact", async () => {
    const outputDir = await makeTempDir();
    const tampered = Buffer.from(built.buffer);
    tampered[0] = 0;
    await assert.rejects(
      () => packageRelease({ rootDir, outputDir, dotmBuffer: tampered }),
      /ZIP archive is invalid|verification failed/,
    );
    const tempRoot = await makeTempDir();
    await fs.writeFile(path.join(tempRoot, "package.json"), JSON.stringify({ version: "1.2.3" }));
    await assert.rejects(() => packageRelease({ rootDir: tempRoot, outputDir }), /ENOENT/);
  });
});
