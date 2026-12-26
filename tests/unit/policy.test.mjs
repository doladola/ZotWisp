// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FORBIDDEN_MACRO_PATTERNS, findForbiddenMacroContent } from "../../scripts/lib/policy.mjs";

describe("macro security policy", () => {
  it("flags every forbidden API and pattern", () => {
    const samples = [
      ["eval", "function f() { eval('1'); }"],
      ["new-function", "function f() { return new Function('return 1'); }"],
      ["fetch", "function f() { fetch('x'); }"],
      ["xmlhttprequest", "function f() { new XMLHttpRequest(); }"],
      ["websocket", "function f() { new WebSocket('x'); }"],
      ["dynamic-import", "function f() { import('x'); }"],
      ["activex", "function f() { new ActiveXObject('x'); }"],
      ["createobject", "function f() { CreateObject('x'); }"],
      ["cmd", "function f() { Shell('cmd.exe /c dir'); }"],
      ["powershell", "function f() { Shell('powershell.exe'); }"],
      ["wscript", "function f() { Shell('wscript.exe'); }"],
      ["mshta", "function f() { Shell('mshta.exe'); }"],
      ["http-url", "function f() { return 'https://example.invalid'; }"],
      ["http-url", "function f() { return 'HTTP://EXAMPLE.INVALID'; }"],
    ];
    for (const [expectedId, source] of samples) {
      const violations = findForbiddenMacroContent(source);
      assert.ok(
        violations.some((violation) => violation.id === expectedId),
        `expected ${expectedId} for ${source}`,
      );
    }
    assert.equal(FORBIDDEN_MACRO_PATTERNS.length, 13);
  });

  it("allows the documented shell and ffi host bridge", () => {
    const source = [
      "function f() {",
      "  var lib = ffi.LoadLibrary('kernel32', { GetEnvironmentVariableW: { returnType: 'uint32' } });",
      "  var result = Shell('\"C:\\\\Program Files\\\\Zotero\\\\zotero.exe\" -silent', 1);",
      "  var command = 'command';",
      "  var retrieval = 'retrieval';",
      "  var evaluate = 'not a call';",
      "  return result;",
      "}",
    ].join("\n");
    assert.deepEqual(findForbiddenMacroContent(source), []);
  });

  it("reports the first occurrence index and rejects non-strings", () => {
    const violations = findForbiddenMacroContent("function f() {  eval('x'); }");
    assert.equal(violations.length, 1);
    assert.equal(violations[0].id, "eval");
    assert.equal(violations[0].index, 16);
    assert.throws(() => findForbiddenMacroContent(/** @type {any} */ (null)), TypeError);
  });
});
