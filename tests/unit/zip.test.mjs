// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { unzipSync } from "fflate";
import { crc32, createZip, validateEntryName } from "../../scripts/lib/zip.mjs";

const encoder = new TextEncoder();

describe("crc32", () => {
  it("matches standard check vectors", () => {
    assert.equal(crc32(""), 0);
    assert.equal(crc32("123456789"), 0xcbf43926);
    assert.equal(crc32("hello"), 0x3610a686);
    assert.equal(crc32(Buffer.from("hello")), 0x3610a686);
    assert.equal(crc32(encoder.encode("hello")), 0x3610a686);
  });

  it("handles empty binary data and rejects unsupported types", () => {
    assert.equal(crc32(new Uint8Array([0, 0, 0, 0])), 0x2144df1c);
    assert.throws(() => crc32(/** @type {any} */ (42)), TypeError);
    assert.throws(() => crc32(/** @type {any} */ (null)), TypeError);
  });
});

describe("validateEntryName", () => {
  it("accepts safe relative forward-slash paths", () => {
    assert.equal(validateEntryName("word/document.xml"), "word/document.xml");
    assert.equal(validateEntryName("[Content_Types].xml"), "[Content_Types].xml");
    assert.equal(validateEntryName("a/b/c.txt"), "a/b/c.txt");
  });

  it("rejects unsafe or malformed names", () => {
    for (const name of [
      "",
      "/absolute",
      "C:/windows/file",
      "a\\b",
      "a/../b",
      "../evil",
      "./a",
      "a//b",
      "a/",
      "a/./b",
      "a\0b",
      null,
      42,
    ]) {
      assert.throws(() => validateEntryName(/** @type {any} */ (name)), /ZIP entry name|non-empty/);
    }
  });
});

describe("createZip", () => {
  it("creates a valid deterministic archive readable by fflate", () => {
    const entries = [
      { name: "b.txt", data: "hello world" },
      { name: "dir/a.bin", data: new Uint8Array([0, 1, 2, 250, 255]) },
      { name: "empty.txt", data: "" },
    ];
    const first = createZip(entries);
    const second = createZip(entries);
    assert.deepEqual(first, second);
    const extracted = unzipSync(new Uint8Array(first));
    assert.deepEqual(Object.keys(extracted).sort(), ["b.txt", "dir/a.bin", "empty.txt"]);
    assert.equal(new TextDecoder().decode(extracted["b.txt"]), "hello world");
    assert.deepEqual([...extracted["dir/a.bin"]], [0, 1, 2, 250, 255]);
    assert.equal(extracted["empty.txt"].length, 0);
  });

  it("uses fixed DOS timestamps, UTF-8 flag, deflate method, and no extra fields", () => {
    const zip = createZip([{ name: "a.txt", data: "abc" }]);
    assert.equal(zip.readUInt32LE(0), 0x04034b50);
    assert.equal(zip.readUInt16LE(4), 20);
    assert.equal(zip.readUInt16LE(6), 0x0800);
    assert.equal(zip.readUInt16LE(8), 8);
    assert.equal(zip.readUInt16LE(10), 0); // 00:00:00
    assert.equal(zip.readUInt16LE(12), 0x0021); // 1980-01-01
    assert.equal(zip.readUInt32LE(14), crc32("abc"));
    assert.equal(zip.readUInt16LE(26), 5);
    assert.equal(zip.readUInt16LE(28), 0);
    const centralOffset = zip.readUInt32LE(zip.length - 6);
    assert.equal(zip.readUInt32LE(centralOffset), 0x02014b50);
    assert.equal(zip.readUInt16LE(centralOffset + 12), 0);
    assert.equal(zip.readUInt16LE(centralOffset + 14), 0x0021);
    assert.equal(zip.readUInt32LE(centralOffset + 42), 0);
    assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
    assert.equal(zip.readUInt16LE(zip.length - 14), 1);
    assert.equal(zip.readUInt16LE(zip.length - 12), 1);
  });

  it("supports Unicode names and empty archives", () => {
    const zip = createZip([{ name: "文件夹/说明.txt", data: "内容" }]);
    const extracted = unzipSync(new Uint8Array(zip));
    assert.equal(new TextDecoder().decode(extracted["文件夹/说明.txt"]), "内容");
    const empty = createZip([]);
    assert.deepEqual(Object.keys(unzipSync(new Uint8Array(empty))), []);
    assert.equal(empty.readUInt32LE(empty.length - 22), 0x06054b50);
  });

  it("rejects duplicate names and malformed input", () => {
    assert.throws(
      () =>
        createZip([
          { name: "a.txt", data: "1" },
          { name: "a.txt", data: "2" },
        ]),
      /Duplicate ZIP entry name/,
    );
    assert.throws(() => createZip(/** @type {any} */ ("nope")), TypeError);
    assert.throws(() => createZip(/** @type {any} */ ([null])), TypeError);
    assert.throws(() => createZip([{ name: "a.txt", data: /** @type {any} */ (42) }]), TypeError);
    assert.throws(() => createZip([], { compressionLevel: 10 }), RangeError);
    assert.throws(() => createZip([], { compressionLevel: 1.5 }), RangeError);
  });

  it("produces different bytes when the content or compression level changes", () => {
    const stored = createZip([{ name: "a.txt", data: "repeated repeated repeated" }], {
      compressionLevel: 0,
    });
    const compressed = createZip([{ name: "a.txt", data: "repeated repeated repeated" }], {
      compressionLevel: 9,
    });
    assert.notDeepEqual(stored, compressed);
    assert.equal(
      new TextDecoder().decode(unzipSync(new Uint8Array(stored))["a.txt"]),
      "repeated repeated repeated",
    );
    assert.equal(
      new TextDecoder().decode(unzipSync(new Uint8Array(compressed))["a.txt"]),
      "repeated repeated repeated",
    );
  });
});
