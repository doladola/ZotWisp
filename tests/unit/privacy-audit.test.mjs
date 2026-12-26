// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { scanTextForPrivacy } from "../../scripts/lib/privacy-audit.mjs";

describe("privacy audit scanner", () => {
  it("allows placeholders and documentation examples", () => {
    const text = [
      "C:\\Users\\<name>\\AppData\\Roaming\\kingsoft\\wps\\startup",
      "C:\\Users\\%USERNAME%\\AppData\\Local\\Kingsoft",
      "C:\\Users\\example\\AppData\\Local",
      "C:\\Users\\runneradmin\\AppData\\Local",
      "C:\\Program Files\\Zotero\\zotero.exe",
      "%APPDATA%\\kingsoft\\wps\\startup",
      "Contact maintainers through GitHub issues.",
      "No private keys or tokens here.",
    ].join("\n");
    assert.deepEqual(scanTextForPrivacy(text), []);
    assert.deepEqual(scanTextForPrivacy(""), []);
    assert.deepEqual(scanTextForPrivacy(/** @type {any} */ (null)), []);
  });

  it("flags concrete user profile paths", () => {
    const concretePath = "C:" + "\\Users\\" + "somebody\\Documents\\paper.docx";
    const findings = scanTextForPrivacy(`prefix\n${concretePath}\n`);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].rule, "user-profile-path");
    assert.equal(findings[0].line, 2);
    assert.equal(findings[0].description, "Concrete user profile directory in an absolute path");
  });

  it("flags concrete email addresses without echoing the address", () => {
    const email = "real.person" + "@" + "example.org";
    const findings = scanTextForPrivacy(`line one\ncontact: ${email}\n`);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].rule, "email-address");
    assert.equal(findings[0].line, 2);
    assert.equal(JSON.stringify(findings).includes("real.person"), false);
  });

  it("flags secret-like tokens and private key blocks", () => {
    const fakeToken = "ghp_" + "a".repeat(36);
    const fakeAws = "AKIA" + "ABCDEFGHIJKLMNOP";
    const fakeSlack = "xoxb-" + "1234567890-abcdef";
    const privateKeyHeader = "-----BEGIN " + "RSA PRIVATE KEY-----";
    const findings = scanTextForPrivacy(
      [fakeToken, fakeAws, fakeSlack, privateKeyHeader].join("\n"),
    );
    assert.deepEqual(
      findings.map((finding) => finding.rule),
      ["github-token", "aws-access-key", "slack-token", "private-key"],
    );
  });

  it("flags each offending line independently", () => {
    const concretePath = "D:" + "\\Users\\" + "alice\\file.txt";
    const email = "a" + "@" + "b.io";
    const findings = scanTextForPrivacy(`${concretePath}\n${email}\n${concretePath}\n`);
    assert.equal(findings.length, 3);
    assert.deepEqual(
      findings.map((finding) => finding.line),
      [1, 2, 3],
    );
  });
});
