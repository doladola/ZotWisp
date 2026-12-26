// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { before, describe, it } from "node:test";
import { zipSync } from "fflate";
import { buildDotm } from "../../scripts/lib/build-dotm.mjs";
import { DotmVerificationError, verifyDotm } from "../../scripts/lib/verify-dotm.mjs";
import { loadParts, repackParts, setTextPart, textPart } from "../helpers/dotm-fixture.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let baseResult;

before(async () => {
  baseResult = await buildDotm({ rootDir });
});

/**
 * @param {Buffer | Uint8Array} buffer
 * @param {RegExp} pattern
 * @param {string} label
 */
function expectVerificationFailure(buffer, pattern, label) {
  assert.throws(
    () => verifyDotm(buffer),
    (error) => {
      assert.ok(error instanceof DotmVerificationError, `${label}: expected DotmVerificationError`);
      assert.match(error.message, pattern, `${label}: ${error.message}`);
      return true;
    },
    label,
  );
}

/**
 * @param {(parts: Record<string, Uint8Array>) => void} mutate
 * @param {RegExp} pattern
 * @param {string} label
 */
function tamper(mutate, pattern, label) {
  const parts = loadParts(baseResult.buffer);
  mutate(parts);
  expectVerificationFailure(repackParts(parts), pattern, label);
}

describe("verifyDotm integrity checks", () => {
  it("accepts Uint8Array input and reports metadata", () => {
    const report = verifyDotm(new Uint8Array(baseResult.buffer), {
      expectedVersion: baseResult.version,
    });
    assert.equal(report.ok, true);
    assert.equal(report.version, baseResult.version);
    assert.equal(report.macroSource, baseResult.macroSource);
    assert.match(report.customUi, /<customUI /);
  });

  it("rejects invalid ZIP data and malformed structure", () => {
    expectVerificationFailure(Buffer.from("not a zip"), /ZIP archive is invalid/, "garbage zip");
    assert.throws(() => verifyDotm(/** @type {any} */ ("string")), TypeError);
  });

  it("rejects missing parts, unexpected parts, VBA payloads, and traversal names", () => {
    tamper(
      (parts) => delete parts["customUI/customUI.xml"],
      /Missing required part/,
      "missing part",
    );
    tamper(
      (parts) => setTextPart(parts, "word/extra.xml", "<x/>"),
      /Unexpected part: word\/extra\.xml/,
      "extra part",
    );
    tamper(
      (parts) => {
        parts["word/vbaProject.bin"] = new Uint8Array([1, 2, 3]);
      },
      /VBA project/,
      "vba payload",
    );
    const parts = loadParts(baseResult.buffer);
    const malicious = { ...parts, "../evil.txt": new TextEncoder().encode("x") };
    const zip = Buffer.from(zipSync(malicious, { level: 6 }));
    expectVerificationFailure(zip, /Unsafe ZIP entry name: \.\.\/evil\.txt/, "traversal entry");
  });
});

describe("verifyDotm XML and OOXML checks", () => {
  it("rejects malformed XML in package parts", () => {
    tamper(
      (parts) => setTextPart(parts, "word/document.xml", "<w:document><w:body></w:document>"),
      /word\/document\.xml is not well-formed XML/,
      "malformed document.xml",
    );
  });

  it("validates content types and override targets", () => {
    tamper(
      (parts) => {
        const contentTypes = textPart(parts, "[Content_Types].xml").replace(
          "application/vnd.ms-word.template.macroEnabledTemplate.main+xml",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
        );
        setTextPart(parts, "[Content_Types].xml", contentTypes);
      },
      /must map \/word\/document\.xml/,
      "wrong document content type",
    );
    tamper(
      (parts) => {
        const contentTypes = textPart(parts, "[Content_Types].xml").replace(
          "</Types>",
          '<Override PartName="/word/missing.xml" ContentType="application/xml"/></Types>',
        );
        setTextPart(parts, "[Content_Types].xml", contentTypes);
      },
      /Override points to a missing part: \/word\/missing\.xml/,
      "override missing target",
    );
    tamper(
      (parts) => {
        const contentTypes = textPart(parts, "[Content_Types].xml")
          .replace('<Default Extension="xml" ContentType="application/xml"/>', "")
          .replace(
            '<Override PartName="/customUI/customUI.xml" ContentType="application/xml"/>',
            "",
          );
        setTextPart(parts, "[Content_Types].xml", contentTypes);
      },
      /No content type declared for part customUI\/customUI\.xml/,
      "undeclared content type",
    );
  });

  it("rejects external, escaping, duplicate, and missing relationships", () => {
    tamper(
      (parts) => {
        const rels = textPart(parts, "_rels/.rels").replace(
          "</Relationships>",
          '<Relationship Id="rIdExt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.invalid/x" TargetMode="External"/></Relationships>',
        );
        setTextPart(parts, "_rels/.rels", rels);
      },
      /TargetMode="External"|external relationships are forbidden/,
      "external relationship",
    );
    tamper(
      (parts) => {
        const rels = textPart(parts, "word/_rels/document.xml.rels").replace(
          'Type="http://www.wps.cn/officeDocument/2018/jdeExtension" Target="JDEData.bin"',
          'Type="http://www.wps.cn/officeDocument/2018/jdeExtension" Target="../../outside.bin"',
        );
        setTextPart(parts, "word/_rels/document.xml.rels", rels);
      },
      /escapes the package root/,
      "escaping relationship",
    );
    tamper(
      (parts) => {
        const rels = textPart(parts, "word/_rels/document.xml.rels").replace(
          /<Relationship Id="rIdJde"[^>]*\/>/,
          "",
        );
        setTextPart(parts, "word/_rels/document.xml.rels", rels);
      },
      /Document relationship http:\/\/www\.wps\.cn\/officeDocument\/2018\/jdeExtension must target word\/JDEData\.bin/,
      "missing jde relation",
    );
    tamper(
      (parts) => {
        const rels = textPart(parts, "_rels/.rels").replace(
          "</Relationships>",
          '<Relationship Id="rId1" Type="http://example.invalid/dup" Target="word/styles.xml"/></Relationships>',
        );
        setTextPart(parts, "_rels/.rels", rels);
      },
      /duplicate relationship Id: rId1/,
      "duplicate relationship id",
    );
    tamper(
      (parts) => {
        const rels = textPart(parts, "_rels/.rels").replace(
          'Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"',
          'Type="" Target="docProps/app.xml"',
        );
        setTextPart(parts, "_rels/.rels", rels);
      },
      /must have Id, Type, and Target/,
      "incomplete relationship",
    );
  });

  it("validates the CustomUI callback contract and forbids dynamic icon attributes", () => {
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          /\s*<button id="ZotWispRefresh"[^>]*\/>/,
          "",
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /customUI buttons must match protocol order/,
      "missing button",
    );
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          'id="ZotWispRefresh" label="Refresh" onAction="ZotWispOnAction"',
          'id="ZotWispRefresh" label="Refresh" onAction="WrongAction"',
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /must use onAction="ZotWispOnAction"/,
      "wrong onAction",
    );
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          'id="ZotWispRefresh"',
          'id="ZotWispRefresh" imageMso="Refresh"',
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /imageMso|forbidden attribute/,
      "imageMso",
    );
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          'id="ZotWispRefresh"',
          'id="ZotWispRefresh" getLabel="DynamicLabel"',
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /getLabel|forbidden attribute/,
      "dynamic label",
    );
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          'id="ZotWispRefresh" label="Refresh"',
          'id="ZotWispRefresh" label="Refresh" size="huge"',
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /unsupported size huge/,
      "invalid button size",
    );
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          'onLoad="rxIRibbonUI_onLoad"',
          'onLoad="wrongLoad"',
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /onLoad must be rxIRibbonUI_onLoad/,
      "wrong onLoad",
    );
    tamper(
      (parts) => {
        const customUi = textPart(parts, "customUI/customUI.xml").replace(
          'label="Refresh"',
          'label=""',
        );
        setTextPart(parts, "customUI/customUI.xml", customUi);
      },
      /must have a label/,
      "empty button label",
    );
  });

  it("validates JDEData XML shape, macro ES5, top-level rules, and security policy", () => {
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace(
          "<name>Project</name>",
          "<name>Other</name>",
        );
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /project name must be Project/,
      "wrong project name",
    );
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace('name="main"', 'name="other"');
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /codemodule named main/,
      "wrong module name",
    );
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace(
          /<codetext>[\s\S]*?<\/codetext>/,
          "<codetext>function ZotWispOnAction(control) { eval('1'); }\nfunction rxIRibbonUI_onLoad() {}\n</codetext>",
        );
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /security policy/,
      "forbidden eval",
    );
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace(
          /<codetext>[\s\S]*?<\/codetext>/,
          "<codetext>var x = 1;\nfunction ZotWispOnAction(control) {}\nfunction rxIRibbonUI_onLoad() {}\n</codetext>",
        );
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /VariableDeclaration is not allowed in a WPS JSA template/,
      "top-level variable",
    );
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace(
          /<codetext>[\s\S]*?<\/codetext>/,
          "<codetext>const x = 1;\nfunction ZotWispOnAction(control) {}\nfunction rxIRibbonUI_onLoad() {}\n</codetext>",
        );
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /not valid ES5/,
      "non-ES5 macro",
    );
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace(
          /<codetext>[\s\S]*?<\/codetext>/,
          "<codetext>function rxIRibbonUI_onLoad() {}</codetext>",
        );
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /missing top-level function ZotWispOnAction/,
      "missing callback",
    );
    tamper(
      (parts) => {
        const jde = textPart(parts, "word/JDEData.bin").replace(
          /<codetext>[\s\S]*?<\/codetext>/,
          "<codetext></codetext>",
        );
        setTextPart(parts, "word/JDEData.bin", jde);
      },
      /<codetext> must not be empty/,
      "empty codetext",
    );
    tamper(
      (parts) => setTextPart(parts, "word/JDEData.bin", "<document><broken></document>"),
      /word\/JDEData\.bin is not well-formed XML/,
      "malformed JDEData",
    );
  });

  it("validates version metadata, template tokens, and expected versions", () => {
    tamper(
      (parts) => {
        const core = textPart(parts, "docProps/core.xml").replace(
          /<dc:description>ZotWisp [^<]+<\/dc:description>/,
          "<dc:description>ZotWisp {{VERSION}}</dc:description>",
        );
        setTextPart(parts, "docProps/core.xml", core);
      },
      /unresolved template token/,
      "unresolved version token",
    );
    tamper(
      (parts) => {
        const core = textPart(parts, "docProps/core.xml").replace(
          /<dc:description>[^<]+<\/dc:description>/,
          "<dc:description>No version here</dc:description>",
        );
        setTextPart(parts, "docProps/core.xml", core);
      },
      /must include the ZotWisp version/,
      "missing version metadata",
    );
    assert.throws(
      () => verifyDotm(baseResult.buffer, { expectedVersion: "9.9.9" }),
      /** @param {unknown} error */ (error) => {
        assert.ok(error instanceof DotmVerificationError);
        assert.match(error.message, /does not match expected 9\.9\.9/);
        assert.match(error.message, /Macro banner must include version 9\.9\.9/);
        return true;
      },
    );
  });
});
