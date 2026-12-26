// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RIBBON_CONFIG } from "../../src/ribbon/ribbon.config.mjs";
import {
  BUTTONS,
  ON_ACTION_CALLBACK,
  ON_LOAD_CALLBACK,
  commandForControlId,
} from "../../src/shared/protocol.js";

describe("ribbon and protocol contract", () => {
  it("maps every ribbon button to exactly one allowed Zotero command", () => {
    const ribbonIds = RIBBON_CONFIG.groups.flatMap((group) =>
      group.buttons.map((button) => button.id),
    );
    const protocolIds = BUTTONS.map((button) => button.id);
    assert.deepEqual(ribbonIds, protocolIds);
    for (const id of ribbonIds) {
      const command = commandForControlId(id);
      assert.equal(typeof command, "string");
      assert.ok(command && command.length > 0);
    }
  });

  it("uses the shared callback names and leaves no orphan protocol button", () => {
    assert.equal(RIBBON_CONFIG.onAction, ON_ACTION_CALLBACK);
    assert.equal(RIBBON_CONFIG.onLoad, ON_LOAD_CALLBACK);
    const ribbonIds = new Set(
      RIBBON_CONFIG.groups.flatMap((group) => group.buttons.map((button) => button.id)),
    );
    for (const button of BUTTONS) {
      assert.equal(ribbonIds.has(button.id), true);
    }
    assert.equal(ribbonIds.size, BUTTONS.length);
  });

  it("keeps all control ids unique across tab, groups, and buttons", () => {
    const ids = [
      RIBBON_CONFIG.tab.id,
      ...RIBBON_CONFIG.groups.map((group) => group.id),
      ...RIBBON_CONFIG.groups.flatMap((group) => group.buttons.map((button) => button.id)),
    ];
    assert.equal(new Set(ids).size, ids.length);
  });
});
