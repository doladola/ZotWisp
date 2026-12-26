// SPDX-License-Identifier: GPL-3.0-or-later
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createZip } from "./zip.mjs";
import { verifyDotm } from "./verify-dotm.mjs";

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * @param {string | Uint8Array} data
 * @returns {string}
 */
export function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

/**
 * @param {{ name: string, data: string | Uint8Array }[]} entries
 * @returns {string}
 */
function formatChecksums(entries) {
  return (
    entries
      .map((entry) => ({
        name: entry.name,
        hash: sha256Hex(
          typeof entry.data === "string" ? Buffer.from(entry.data, "utf8") : entry.data,
        ),
      }))
      .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))
      .map((entry) => `${entry.hash}  ${entry.name}`)
      .join("\n") + "\n"
  );
}

/**
 * Package release assets from an already built dist/ZotWisp.dotm.
 *
 * @param {{ rootDir?: string, outputDir?: string, dotmBuffer?: Buffer | Uint8Array }} [options]
 */
export async function packageRelease(options = {}) {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const packageJson = JSON.parse(await fs.readFile(path.join(rootDir, "package.json"), "utf8"));
  const version = packageJson.version;
  if (typeof version !== "string" || !VERSION_PATTERN.test(version)) {
    throw new Error(`Invalid package version: ${String(version)}`);
  }

  const dotmPath = path.join(rootDir, "dist", "ZotWisp.dotm");
  const dotm = options.dotmBuffer ? Buffer.from(options.dotmBuffer) : await fs.readFile(dotmPath);
  verifyDotm(dotm, { expectedVersion: version });

  const outputDir = path.resolve(options.outputDir ?? path.join(rootDir, "dist", "release"));
  await fs.rm(outputDir, { recursive: true, force: true });
  await fs.mkdir(outputDir, { recursive: true });

  /**
   * @param {string} relativePath
   * @returns {Promise<string | null>}
   */
  const readOptionalText = async (relativePath) => {
    try {
      return await fs.readFile(path.join(rootDir, relativePath), "utf8");
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        return null;
      }
      throw error;
    }
  };

  /** @type {{ name: string, data: string | Uint8Array }[]} */
  const bundleEntries = [{ name: "ZotWisp.dotm", data: dotm }];
  for (const [name, relativePath] of [
    ["LICENSE", "LICENSE"],
    ["README.md", "README.md"],
    ["README.zh-CN.md", "README.zh-CN.md"],
    ["install.ps1", "scripts/install.ps1"],
    ["uninstall.ps1", "scripts/uninstall.ps1"],
  ]) {
    const content = await readOptionalText(relativePath);
    if (content !== null) {
      bundleEntries.push({ name, data: content });
    }
  }
  const innerChecksums = formatChecksums(bundleEntries);
  const zipEntries = [...bundleEntries, { name: "SHA256SUMS.txt", data: innerChecksums }].sort(
    (left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0),
  );
  const zipBuffer = createZip(zipEntries);

  const dotmAssetName = "ZotWisp.dotm";
  const zipAssetName = `ZotWisp-${version}.zip`;
  const sbomAssetName = `ZotWisp-${version}.cdx.json`;

  await fs.writeFile(path.join(outputDir, dotmAssetName), dotm);
  await fs.writeFile(path.join(outputDir, zipAssetName), zipBuffer);

  const sbomRaw = execSync("npm sbom --sbom-format=cyclonedx", {
    cwd: rootDir,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  }).trim();
  let sbom;
  try {
    sbom = JSON.parse(sbomRaw);
  } catch (error) {
    throw new Error("npm sbom did not return valid JSON", { cause: error });
  }
  if (!sbom || sbom.bomFormat !== "CycloneDX") {
    throw new Error("npm sbom did not produce a CycloneDX document");
  }
  await fs.writeFile(path.join(outputDir, sbomAssetName), sbomRaw + "\n");

  const outerChecksums = formatChecksums([
    { name: dotmAssetName, data: dotm },
    { name: zipAssetName, data: zipBuffer },
    { name: sbomAssetName, data: Buffer.from(sbomRaw + "\n", "utf8") },
  ]);
  await fs.writeFile(path.join(outputDir, "SHA256SUMS.txt"), outerChecksums);

  const files = [dotmAssetName, zipAssetName, sbomAssetName, "SHA256SUMS.txt"];
  return {
    version,
    outputDir,
    files,
    dotmSha256: sha256Hex(dotm),
    zipSha256: sha256Hex(zipBuffer),
    zipEntries: zipEntries.map((entry) => entry.name),
  };
}
