// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MESSAGES, formatLaunchFailure } from "../../src/macro/messages.js";

describe("messages", () => {
  it("provides bilingual English and Chinese text for every message", () => {
    const keys = Object.keys(MESSAGES);
    assert.deepEqual(keys.sort(), [
      "LAUNCH_FAILED",
      "NO_DOCUMENT",
      "NO_DOCUMENT_PATH",
      "ZOTERO_NOT_FOUND",
    ]);
    for (const key of keys) {
      const message = MESSAGES[key];
      assert.equal(typeof message, "string");
      const lines = message.split("\n");
      assert.equal(lines.length, 2, `${key} should have one line per language`);
      assert.match(lines[0], /[A-Za-z]/, `${key} English line`);
      assert.match(lines[1], /[\u4e00-\u9fff]/, `${key} Chinese line`);
    }
    assert.equal(Object.isFrozen(MESSAGES), true);
  });

  it("formats launch failures with optional exception detail", () => {
    assert.equal(
      formatLaunchFailure(new Error("Function excute faild")),
      `${MESSAGES.LAUNCH_FAILED}\nFunction excute faild`,
    );
    assert.equal(formatLaunchFailure("  raw detail  "), `${MESSAGES.LAUNCH_FAILED}\nraw detail`);
    assert.equal(formatLaunchFailure(""), MESSAGES.LAUNCH_FAILED);
    assert.equal(formatLaunchFailure("   "), MESSAGES.LAUNCH_FAILED);
    assert.equal(formatLaunchFailure(null), MESSAGES.LAUNCH_FAILED);
    assert.equal(formatLaunchFailure(undefined), MESSAGES.LAUNCH_FAILED);
    assert.equal(formatLaunchFailure({}), MESSAGES.LAUNCH_FAILED);
    assert.equal(formatLaunchFailure({ message: 42 }), `${MESSAGES.LAUNCH_FAILED}\n42`);
    assert.equal(formatLaunchFailure(new Error("")), MESSAGES.LAUNCH_FAILED);
  });
});
