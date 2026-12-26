// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { prepareRelease } from "../../scripts/lib/prepare-release.mjs";

/** @type {string[]} */
const tempDirs = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

async function makeFixture(version = "0.1.0") {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), "zotwisp-release-"));
  tempDirs.push(rootDir);
  await fs.writeFile(
    path.join(rootDir, "package.json"),
    JSON.stringify(
      { name: "zotwisp", version, private: true, scripts: { test: "node --test" } },
      null,
      2,
    ) + "\n",
  );
  await fs.writeFile(
    path.join(rootDir, "package-lock.json"),
    JSON.stringify(
      {
        name: "zotwisp",
        version,
        lockfileVersion: 3,
        requires: true,
        packages: { "": { name: "zotwisp", version, license: "GPL-3.0-or-later" } },
      },
      null,
      2,
    ) + "\n",
  );
  await fs.writeFile(
    path.join(rootDir, "CHANGELOG.md"),
    [
      "# Changelog",
      "",
      "## [Unreleased]",
      "",
      "## [1.2.0] - 2026-12-26",
      "",
      "- Added something.",
      "",
    ].join("\n"),
  );
  return rootDir;
}

describe("prepareRelease", () => {
  it("updates package.json and package-lock.json when CHANGELOG has the section", async () => {
    const rootDir = await makeFixture();
    const result = await prepareRelease({ rootDir, version: "1.2.0" });
    assert.equal(result.version, "1.2.0");
    assert.equal(result.updated.length, 2);
    const pkg = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
    assert.equal(pkg.version, "1.2.0");
    assert.deepEqual(pkg.scripts, { test: "node --test" });
    const lock = JSON.parse(await fs.readFile(path.join(rootDir, "package-lock.json"), "utf8"));
    assert.equal(lock.version, "1.2.0");
    assert.equal(lock.packages[""].version, "1.2.0");
    assert.equal(lock.lockfileVersion, 3);
  });

  it("supports prerelease versions and works without a lockfile", async () => {
    const rootDir = await makeFixture();
    await fs.rm(path.join(rootDir, "package-lock.json"));
    await fs.appendFile(path.join(rootDir, "CHANGELOG.md"), "\n## [1.3.0-rc.1]\n\n- RC.\n");
    const result = await prepareRelease({ rootDir, version: "1.3.0-rc.1" });
    assert.deepEqual(
      result.updated.map((file) => path.basename(file)),
      ["package.json"],
    );
  });

  it("fails when CHANGELOG lacks the matching section", async () => {
    const rootDir = await makeFixture();
    await assert.rejects(
      () => prepareRelease({ rootDir, version: "1.2.1" }),
      /CHANGELOG\.md is missing a "## \[1\.2\.1\]" section/,
    );
    const pkg = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
    assert.equal(pkg.version, "0.1.0");
  });

  it("rejects invalid versions before touching files", async () => {
    const rootDir = await makeFixture();
    for (const version of ["", "1.2", "v1.2.0", "1.2.0 beta", null, undefined]) {
      await assert.rejects(() => prepareRelease({ rootDir, version }), /Invalid semantic version/);
    }
    const pkg = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
    assert.equal(pkg.version, "0.1.0");
  });

  it("propagates malformed package-lock errors", async () => {
    const rootDir = await makeFixture();
    await fs.writeFile(path.join(rootDir, "package-lock.json"), "{ not json");
    await assert.rejects(() => prepareRelease({ rootDir, version: "1.2.0" }), SyntaxError);
  });
});
