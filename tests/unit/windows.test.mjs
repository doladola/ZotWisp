// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  joinWindowsPath,
  quoteWindowsArgument,
  resolveDocumentPath,
} from "../../src/macro/windows.js";
import { parseWindowsCommandLine } from "../helpers/argv.mjs";

describe("resolveDocumentPath", () => {
  it("joins Path and Name like the official VBA template", () => {
    assert.equal(
      resolveDocumentPath({ Path: "D:\\Documents", Name: "paper.docx" }),
      "D:\\Documents\\paper.docx",
    );
  });

  it("normalizes trailing separators without doubling them", () => {
    assert.equal(
      resolveDocumentPath({ Path: "D:\\Documents\\", Name: "paper.docx" }),
      "D:\\Documents\\paper.docx",
    );
    assert.equal(
      resolveDocumentPath({ Path: "D:\\Documents\\\\\\", Name: "paper.docx" }),
      "D:\\Documents\\paper.docx",
    );
    assert.equal(
      resolveDocumentPath({ Path: "D:/Documents/", Name: "paper.docx" }),
      "D:\\Documents\\paper.docx",
    );
  });

  it("handles drive roots and UNC roots", () => {
    assert.equal(resolveDocumentPath({ Path: "C:\\", Name: "file.docx" }), "C:\\file.docx");
    assert.equal(
      resolveDocumentPath({ Path: "\\\\server\\share\\", Name: "file.docx" }),
      "\\\\server\\share\\file.docx",
    );
    assert.equal(resolveDocumentPath({ Path: "\\", Name: "file.docx" }), "\\file.docx");
  });

  it("falls back to Name for unsaved documents (empty Path)", () => {
    assert.equal(resolveDocumentPath({ Path: "", Name: "Document1" }), "Document1");
    assert.equal(resolveDocumentPath({ Name: "Document1" }), "Document1");
    assert.equal(resolveDocumentPath({ Path: null, Name: "文字文稿1" }), "文字文稿1");
  });

  it("preserves spaces, parentheses, and non-ASCII names", () => {
    assert.equal(
      resolveDocumentPath({ Path: "D:\\My Research\\论文", Name: "初稿 (2026).docx" }),
      "D:\\My Research\\论文\\初稿 (2026).docx",
    );
  });

  it("returns an empty string when no usable document name exists", () => {
    assert.equal(resolveDocumentPath({ Path: "D:\\Documents", Name: "" }), "");
    assert.equal(resolveDocumentPath({ Path: "D:\\Documents" }), "");
    assert.equal(resolveDocumentPath({ Name: 42 }), "");
    assert.equal(resolveDocumentPath({}), "");
    assert.equal(resolveDocumentPath(null), "");
    assert.equal(resolveDocumentPath(undefined), "");
    assert.equal(resolveDocumentPath("D:\\file.docx"), "");
  });

  it("joinWindowsPath handles missing names and non-string directory values", () => {
    assert.equal(joinWindowsPath("D:\\Docs", ""), "");
    assert.equal(joinWindowsPath("D:\\Docs", null), "");
    assert.equal(joinWindowsPath(null, "file.docx"), "file.docx");
    assert.equal(joinWindowsPath("", "file.docx"), "file.docx");
  });
});

describe("quoteWindowsArgument", () => {
  it("quotes empty arguments and simple tokens only when requested", () => {
    assert.equal(quoteWindowsArgument(""), '""');
    assert.equal(quoteWindowsArgument(null), '""');
    assert.equal(quoteWindowsArgument(undefined), '""');
    assert.equal(quoteWindowsArgument("-silent"), "-silent");
    assert.equal(quoteWindowsArgument("-silent", true), '"-silent"');
    assert.equal(quoteWindowsArgument("C:\\Zotero\\zotero.exe"), "C:\\Zotero\\zotero.exe");
    assert.equal(quoteWindowsArgument("C:\\Zotero\\zotero.exe", true), '"C:\\Zotero\\zotero.exe"');
  });

  it("wraps arguments containing whitespace or quotes", () => {
    assert.equal(
      quoteWindowsArgument("C:\\Program Files\\Zotero\\zotero.exe"),
      '"C:\\Program Files\\Zotero\\zotero.exe"',
    );
    assert.equal(
      quoteWindowsArgument("D:\\My Docs\\初稿 (2026).docx"),
      '"D:\\My Docs\\初稿 (2026).docx"',
    );
    assert.equal(quoteWindowsArgument('a"b'), '"a\\"b"');
  });

  it("escapes backslashes before quotes and at the end of quoted arguments", () => {
    assert.equal(quoteWindowsArgument("C:\\dir\\", true), '"C:\\dir\\\\"');
    assert.equal(quoteWindowsArgument("C:\\dir\\"), "C:\\dir\\");
    assert.equal(quoteWindowsArgument('a\\"b'), '"a\\\\\\"b"');
    assert.equal(quoteWindowsArgument('a\\\\"b'), '"a\\\\\\\\\\"b"');
    assert.equal(quoteWindowsArgument("a b\\"), '"a b\\\\"');
  });

  it("round-trips through a CommandLineToArgvW-compatible parser", () => {
    const cases = [
      "C:\\Program Files\\Zotero\\zotero.exe",
      "D:\\My Research\\论文\\初稿 (2026).docx",
      "C:\\dir\\",
      "C:\\dir with space\\",
      'quote"inside',
      'backslash\\"quote',
      'trailing\\\\\\"mix\\\\',
      "tab\tseparated",
      "",
      "simple",
      "中文 路径 (1) & 100%",
    ];
    for (const value of cases) {
      const quoted = quoteWindowsArgument(value, true);
      const parsed = parseWindowsCommandLine(quoted);
      assert.equal(parsed.length, 1, `single argument for ${JSON.stringify(value)}`);
      assert.equal(parsed[0], value, `round-trip for ${JSON.stringify(value)}`);
    }
    const commandLine =
      "zotero.exe -silent " + cases.map((value) => quoteWindowsArgument(value, true)).join(" ");
    const parsed = parseWindowsCommandLine(commandLine);
    assert.deepEqual(parsed, ["zotero.exe", "-silent", ...cases]);
  });
});
