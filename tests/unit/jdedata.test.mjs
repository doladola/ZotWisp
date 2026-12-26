// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DOMParser } from "@xmldom/xmldom";
import { escapeXmlAttribute, escapeXmlText, generateJdeData } from "../../scripts/lib/jdedata.mjs";

/**
 * @param {string} xml
 */
function parseXml(xml) {
  const issues = [];
  const document = new DOMParser({
    onError: (level, message) => issues.push(`${level}: ${message}`),
  }).parseFromString(xml, "text/xml");
  assert.deepEqual(issues, []);
  return document;
}

describe("XML escaping helpers", () => {
  it("escapes XML text and attributes", () => {
    assert.equal(escapeXmlText("a & b < c > d \" e ' f"), "a &amp; b &lt; c &gt; d \" e ' f");
    assert.equal(
      escapeXmlAttribute("a & b < c > d \" e ' f"),
      "a &amp; b &lt; c &gt; d &quot; e &apos; f",
    );
  });
});

describe("generateJdeData", () => {
  it("generates the verified WPS JSA project XML shape", () => {
    const source = 'function Demo() {\n  var x = 1 < 2 && 3 > 2;\n  return "ok & done";\n}\n';
    const xml = generateJdeData({ source });
    const document = parseXml(xml);
    const root = document.documentElement;
    assert.equal(root.tagName, "document");
    assert.equal(root.getAttribute("version"), "2.0");
    assert.equal(document.getElementsByTagName("name")[0].textContent, "Project");
    const property = document.getElementsByTagName("property")[0];
    assert.equal(property.getAttribute("desc"), "");
    assert.equal(property.getAttribute("lock"), "false");
    assert.equal(property.getAttribute("password"), "");
    assert.equal(document.getElementsByTagName("activemodule")[0].textContent, "1");
    const module = document.getElementsByTagName("codemodule")[0];
    assert.equal(module.getAttribute("name"), "main");
    assert.equal(module.getAttribute("id"), "1");
    const window = document.getElementsByTagName("window")[0];
    assert.equal(window.getAttribute("cursorpos"), "0");
    assert.equal(window.getAttribute("actived"), "true");
    assert.equal(window.getAttribute("visible"), "true");
    assert.equal(document.getElementsByTagName("codetext")[0].textContent, source);
    assert.equal(document.getElementsByTagName("functionsdata").length, 1);
    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8" \?>\n/);
    assert.equal(xml.endsWith("\n"), true);
  });

  it("round-trips XML-sensitive text, CDATA terminators, and Unicode", () => {
    const source =
      "function Demo() {\n" +
      "  var a = 1 < 2 && 3 > 2 ? \"x & y\" : 'q';\n" +
      '  var b = "]]>";\n' +
      "  var 中文变量 = '你好，世界';\n" +
      "}\n";
    const xml = generateJdeData({ source });
    const document = parseXml(xml);
    assert.equal(document.getElementsByTagName("codetext")[0].textContent, source);
    assert.equal(xml.includes("<![CDATA["), false);
    assert.equal(generateJdeData({ source }), xml);
  });

  it("escapes project metadata and attributes", () => {
    const xml = generateJdeData({
      source: "function Demo() {}",
      projectName: "A & B <C>",
      moduleName: 'mod"ule',
      password: 'p"w<&',
    });
    const document = parseXml(xml);
    assert.equal(document.getElementsByTagName("name")[0].textContent, "A & B <C>");
    const module = document.getElementsByTagName("codemodule")[0];
    assert.equal(module.getAttribute("name"), 'mod"ule');
    assert.equal(document.getElementsByTagName("property")[0].getAttribute("password"), 'p"w<&');
  });

  it("rejects invalid sources and metadata", () => {
    assert.throws(() => generateJdeData(/** @type {any} */ (undefined)), TypeError);
    assert.throws(() => generateJdeData({}), TypeError);
    assert.throws(() => generateJdeData({ source: "" }), TypeError);
    assert.throws(() => generateJdeData({ source: 42 }), TypeError);
    assert.throws(() => generateJdeData({ source: "function f() {}\u0000" }), RangeError);
    assert.throws(() => generateJdeData({ source: "function f() {}\u0007" }), RangeError);
    assert.throws(() => generateJdeData({ source: "function f() {}", projectName: "" }), TypeError);
    assert.throws(() => generateJdeData({ source: "function f() {}", moduleName: "" }), TypeError);
    assert.throws(() => generateJdeData({ source: "function f() {}", password: 123 }), TypeError);
    assert.throws(
      () => generateJdeData({ source: "function f() {}", projectName: "bad\u0001" }),
      RangeError,
    );
    assert.throws(
      () => generateJdeData({ source: "function f() {}", moduleName: "bad\u0001" }),
      RangeError,
    );
  });

  it("allows tabs, newlines, and carriage returns in source (XML normalizes CRLF to LF)", () => {
    const source = "function f() {\r\n\tvar a = 1;\n}\r\n";
    const xml = generateJdeData({ source });
    assert.equal(
      parseXml(xml).getElementsByTagName("codetext")[0].textContent,
      "function f() {\n\tvar a = 1;\n}\n",
    );
  });
});
