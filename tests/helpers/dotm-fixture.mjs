// SPDX-License-Identifier: GPL-3.0-or-later
import { unzipSync } from "fflate";
import { createZip } from "../../scripts/lib/zip.mjs";

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/**
 * @param {Buffer | Uint8Array} buffer
 * @returns {Record<string, Uint8Array>}
 */
export function loadParts(buffer) {
  return unzipSync(new Uint8Array(buffer));
}

/**
 * @param {Record<string, Uint8Array>} files
 * @param {string} name
 * @returns {string}
 */
export function textPart(files, name) {
  const data = files[name];
  if (!data) {
    throw new Error(`Missing test part: ${name}`);
  }
  return decoder.decode(data);
}

/**
 * @param {Record<string, Uint8Array>} files
 * @param {string} name
 * @param {string} text
 */
export function setTextPart(files, name, text) {
  files[name] = encoder.encode(text);
}

/**
 * @param {Record<string, Uint8Array>} files
 * @returns {Buffer}
 */
export function repackParts(files) {
  const names = Object.keys(files);
  const contentType = "[Content_Types].xml";
  const ordered = names.includes(contentType)
    ? [contentType, ...names.filter((name) => name !== contentType).sort()]
    : names.sort();
  return createZip(ordered.map((name) => ({ name, data: files[name] })));
}
