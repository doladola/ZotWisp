// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Small deterministic ZIP writer.
 *
 * Every entry uses the same DOS timestamp (1980-01-01 00:00:00), UTF-8 names,
 * no extra fields, no comments, and fixed deflate settings. The resulting
 * bytes depend only on the entry names, data, and toolchain zlib version.
 */
import { deflateRawSync } from "node:zlib";

const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;
const VERSION_NEEDED = 20;
const VERSION_MADE_BY = 20;
const UTF8_FLAG = 0x0800;
const METHOD_DEFLATE = 8;
const FIXED_DOS_TIME = 0;
const FIXED_DOS_DATE = (1 << 5) | 1; // 1980-01-01
const MAX_UINT16 = 0xffff;
const MAX_UINT32 = 0xffffffff;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

/**
 * @param {string | Uint8Array | Buffer} data
 * @returns {Buffer}
 */
function toBuffer(data) {
  if (Buffer.isBuffer(data)) {
    return data;
  }
  if (data instanceof Uint8Array) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }
  if (typeof data === "string") {
    return Buffer.from(data, "utf8");
  }
  throw new TypeError("ZIP entry data must be a string, Buffer, or Uint8Array");
}

/**
 * @param {string | Uint8Array | Buffer} data
 * @returns {number}
 */
export function crc32(data) {
  const buffer = toBuffer(data);
  let crc = 0xffffffff;
  for (let index = 0; index < buffer.length; index += 1) {
    crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * @param {string} name
 * @returns {string}
 */
export function validateEntryName(name) {
  if (typeof name !== "string" || name.length === 0) {
    throw new Error("ZIP entry name must be a non-empty string");
  }
  if (name.includes("\\")) {
    throw new Error(`ZIP entry name must use forward slashes: ${name}`);
  }
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) {
    throw new Error(`ZIP entry name must be relative: ${name}`);
  }
  if (name.includes("\0")) {
    throw new Error("ZIP entry name must not contain NUL characters");
  }
  const segments = name.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new Error(`ZIP entry name contains an unsafe path segment: ${name}`);
  }
  return name;
}

/**
 * @param {{ name: string, data: string | Uint8Array | Buffer }[]} entries
 * @param {{ compressionLevel?: number }} [options]
 * @returns {Buffer}
 */
export function createZip(entries, options = {}) {
  if (!Array.isArray(entries)) {
    throw new TypeError("ZIP entries must be an array");
  }
  if (entries.length > MAX_UINT16) {
    throw new RangeError("ZIP archive has too many entries");
  }
  const compressionLevel = options.compressionLevel ?? 9;
  if (!Number.isInteger(compressionLevel) || compressionLevel < 0 || compressionLevel > 9) {
    throw new RangeError("compressionLevel must be an integer between 0 and 9");
  }

  const seenNames = new Set();
  /** @type {Buffer[]} */
  const localParts = [];
  /** @type {Buffer[]} */
  const centralParts = [];
  let localOffset = 0;

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") {
      throw new TypeError("ZIP entries must be objects with name and data");
    }
    const name = validateEntryName(entry.name);
    if (seenNames.has(name)) {
      throw new Error(`Duplicate ZIP entry name: ${name}`);
    }
    seenNames.add(name);

    const nameBytes = Buffer.from(name, "utf8");
    if (nameBytes.length > MAX_UINT16) {
      throw new RangeError(`ZIP entry name is too long: ${name}`);
    }
    const data = toBuffer(entry.data);
    if (data.length > MAX_UINT32) {
      throw new RangeError(`ZIP entry is too large: ${name}`);
    }
    const compressed = deflateRawSync(data, { level: compressionLevel });
    const checksum = crc32(data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(LOCAL_FILE_HEADER_SIGNATURE, 0);
    localHeader.writeUInt16LE(VERSION_NEEDED, 4);
    localHeader.writeUInt16LE(UTF8_FLAG, 6);
    localHeader.writeUInt16LE(METHOD_DEFLATE, 8);
    localHeader.writeUInt16LE(FIXED_DOS_TIME, 10);
    localHeader.writeUInt16LE(FIXED_DOS_DATE, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(CENTRAL_DIRECTORY_SIGNATURE, 0);
    centralHeader.writeUInt16LE(VERSION_MADE_BY, 4);
    centralHeader.writeUInt16LE(VERSION_NEEDED, 6);
    centralHeader.writeUInt16LE(UTF8_FLAG, 8);
    centralHeader.writeUInt16LE(METHOD_DEFLATE, 10);
    centralHeader.writeUInt16LE(FIXED_DOS_TIME, 12);
    centralHeader.writeUInt16LE(FIXED_DOS_DATE, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attributes
    centralHeader.writeUInt32LE(0, 38); // external attributes
    centralHeader.writeUInt32LE(localOffset, 42);

    localParts.push(localHeader, nameBytes, compressed);
    centralParts.push(centralHeader, nameBytes);
    localOffset += localHeader.length + nameBytes.length + compressed.length;
    if (localOffset > MAX_UINT32) {
      throw new RangeError("ZIP archive exceeds the 32-bit size limit");
    }
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const centralOffset = localOffset;
  if (centralSize > MAX_UINT32) {
    throw new RangeError("ZIP central directory exceeds the 32-bit size limit");
  }
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(END_OF_CENTRAL_DIRECTORY_SIGNATURE, 0);
  endRecord.writeUInt16LE(0, 4); // disk number
  endRecord.writeUInt16LE(0, 6); // central directory start disk
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(centralOffset, 16);
  endRecord.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, ...centralParts, endRecord]);
}
