// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AGENT,
  BUTTONS,
  COMMAND_BY_CONTROL_ID,
  COMMAND_LIST,
  COMMANDS,
  ON_ACTION_CALLBACK,
  ON_LOAD_CALLBACK,
  TEMPLATE_VERSION,
  commandForControlId,
  isAllowedCommand,
} from "../../src/shared/protocol.js";

describe("protocol", () => {
  it("pins the verified Zotero WinWord agent contract", () => {
    assert.equal(AGENT, "WinWord");
    assert.equal(TEMPLATE_VERSION, "1");
    assert.equal(ON_ACTION_CALLBACK, "ZotWispOnAction");
    assert.equal(ON_LOAD_CALLBACK, "rxIRibbonUI_onLoad");
  });

  it("defines exactly the seven official Zotero commands", () => {
    assert.deepEqual(
      [...COMMAND_LIST],
      [
        "addEditCitation",
        "addEditBibliography",
        "addNote",
        "addAnnotation",
        "setDocPrefs",
        "refresh",
        "removeCodes",
      ],
    );
    assert.equal(new Set(COMMAND_LIST).size, 7);
    assert.deepEqual(Object.values(COMMANDS).sort(), [...COMMAND_LIST].sort());
  });

  it("has seven unique buttons whose ids and commands agree", () => {
    assert.equal(BUTTONS.length, 7);
    assert.equal(new Set(BUTTONS.map((button) => button.id)).size, 7);
    assert.equal(new Set(BUTTONS.map((button) => button.command)).size, 7);
    assert.equal(Object.keys(COMMAND_BY_CONTROL_ID).length, 7);
    for (const button of BUTTONS) {
      assert.equal(COMMAND_BY_CONTROL_ID[button.id], button.command);
      assert.equal(commandForControlId(button.id), button.command);
      assert.equal(isAllowedCommand(button.command), true);
    }
  });

  it("rejects unknown, non-string, and prototype-key control ids", () => {
    for (const value of [
      undefined,
      null,
      0,
      42,
      true,
      {},
      [],
      "",
      "refresh",
      "ZotWispUnknown",
      "ZotWispRefresh ",
      "toString",
      "constructor",
      "__proto__",
      "hasOwnProperty",
    ]) {
      assert.equal(commandForControlId(value), null);
    }
  });

  it("validates commands strictly", () => {
    for (const command of COMMAND_LIST) {
      assert.equal(isAllowedCommand(command), true);
    }
    for (const value of [
      undefined,
      null,
      "",
      "refresh ",
      "REFRESH",
      "save",
      "addEditCitation;calc",
      "__proto__",
      "toString",
      1,
      {},
    ]) {
      assert.equal(isAllowedCommand(value), false);
    }
  });

  it("freezes the exported tables", () => {
    assert.equal(Object.isFrozen(COMMANDS), true);
    assert.equal(Object.isFrozen(COMMAND_LIST), true);
    assert.equal(Object.isFrozen(BUTTONS), true);
    assert.equal(Object.isFrozen(BUTTONS[0]), true);
    assert.equal(Object.isFrozen(COMMAND_BY_CONTROL_ID), true);
  });
});
