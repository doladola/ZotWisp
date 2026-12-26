// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DOMParser } from "@xmldom/xmldom";
import { generateCustomUi, validateRibbonConfig } from "../../scripts/lib/ribbon.mjs";
import { RIBBON_CONFIG } from "../../src/ribbon/ribbon.config.mjs";
import { BUTTONS, ON_ACTION_CALLBACK, ON_LOAD_CALLBACK } from "../../src/shared/protocol.js";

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

/** @param {any} value */
function cloneConfig(value) {
  return JSON.parse(JSON.stringify(value));
}

describe("RIBBON_CONFIG", () => {
  it("is valid, frozen, and aligned with the protocol", () => {
    assert.doesNotThrow(() => validateRibbonConfig(RIBBON_CONFIG));
    assert.equal(Object.isFrozen(RIBBON_CONFIG), true);
    assert.equal(Object.isFrozen(RIBBON_CONFIG.groups), true);
    assert.equal(RIBBON_CONFIG.onAction, ON_ACTION_CALLBACK);
    assert.equal(RIBBON_CONFIG.onLoad, ON_LOAD_CALLBACK);
    assert.equal(RIBBON_CONFIG.tab.id, "ZotWispTab");
    assert.equal(RIBBON_CONFIG.tab.label, "Zotero");
    assert.deepEqual(
      RIBBON_CONFIG.groups.flatMap((group) => group.buttons.map((button) => button.id)),
      BUTTONS.map((button) => button.id),
    );
    assert.equal(RIBBON_CONFIG.groups.length, 3);
    const labels = RIBBON_CONFIG.groups.flatMap((group) =>
      group.buttons.map((button) => button.label),
    );
    assert.deepEqual(labels, [
      "Add/Edit Citation",
      "Add/Edit Bibliography",
      "Add Note",
      "Add Annotation",
      "Document Preferences",
      "Refresh",
      "Unlink Citations",
    ]);
  });
});

describe("validateRibbonConfig", () => {
  it("rejects invalid configuration shapes", () => {
    assert.throws(() => validateRibbonConfig(null), /must be an object/);
    assert.throws(() => validateRibbonConfig([]), /must be an object/);

    const wrongAction = cloneConfig(RIBBON_CONFIG);
    wrongAction.onAction = "OtherAction";
    assert.throws(() => validateRibbonConfig(wrongAction), /onAction/);

    const wrongLoad = cloneConfig(RIBBON_CONFIG);
    wrongLoad.onLoad = "OtherLoad";
    assert.throws(() => validateRibbonConfig(wrongLoad), /onLoad/);

    const noTab = cloneConfig(RIBBON_CONFIG);
    delete noTab.tab;
    assert.throws(() => validateRibbonConfig(noTab), /requires a tab/);

    const emptyTabId = cloneConfig(RIBBON_CONFIG);
    emptyTabId.tab.id = " ";
    assert.throws(() => validateRibbonConfig(emptyTabId), /Tab id/);

    const emptyTabLabel = cloneConfig(RIBBON_CONFIG);
    emptyTabLabel.tab.label = "";
    assert.throws(() => validateRibbonConfig(emptyTabLabel), /Tab label/);

    const emptyGroups = cloneConfig(RIBBON_CONFIG);
    emptyGroups.groups = [];
    assert.throws(() => validateRibbonConfig(emptyGroups), /at least one group/);

    const badGroup = cloneConfig(RIBBON_CONFIG);
    badGroup.groups[0] = null;
    assert.throws(() => validateRibbonConfig(badGroup), /must be an object/);

    const duplicateId = cloneConfig(RIBBON_CONFIG);
    duplicateId.groups[1].buttons[0].id = duplicateId.tab.id;
    assert.throws(() => validateRibbonConfig(duplicateId), /Duplicate ribbon control id/);

    const duplicateButton = cloneConfig(RIBBON_CONFIG);
    duplicateButton.groups[0].buttons[1].id = duplicateButton.groups[0].buttons[0].id;
    assert.throws(() => validateRibbonConfig(duplicateButton), /Duplicate ribbon control id/);

    const groupWithoutLabel = cloneConfig(RIBBON_CONFIG);
    groupWithoutLabel.groups[0].label = "";
    assert.throws(() => validateRibbonConfig(groupWithoutLabel), /label/);

    const groupWithoutButtons = cloneConfig(RIBBON_CONFIG);
    groupWithoutButtons.groups[0].buttons = [];
    assert.throws(() => validateRibbonConfig(groupWithoutButtons), /at least one button/);

    const buttonWithoutLabel = cloneConfig(RIBBON_CONFIG);
    buttonWithoutLabel.groups[0].buttons[0].label = " ";
    assert.throws(() => validateRibbonConfig(buttonWithoutLabel), /label/);
  });

  it("rejects unsupported button properties, sizes, and malformed buttons", () => {
    const image = cloneConfig(RIBBON_CONFIG);
    image.groups[0].buttons[0].image = "customUI/images/a.png";
    assert.throws(() => validateRibbonConfig(image), /Unsupported button property/);

    const imageMso = cloneConfig(RIBBON_CONFIG);
    imageMso.groups[0].buttons[0].imageMso = "HappyFace";
    assert.throws(() => validateRibbonConfig(imageMso), /Unsupported button property/);

    const badSize = cloneConfig(RIBBON_CONFIG);
    badSize.groups[0].buttons[0].size = "huge";
    assert.throws(() => validateRibbonConfig(badSize), /unsupported size/);

    const nullButton = cloneConfig(RIBBON_CONFIG);
    nullButton.groups[0].buttons[0] = null;
    assert.throws(() => validateRibbonConfig(nullButton), /invalid button/);
  });

  it("requires the exact protocol buttons in the exact order", () => {
    const missing = cloneConfig(RIBBON_CONFIG);
    missing.groups[2].buttons.pop();
    assert.throws(() => validateRibbonConfig(missing), /protocol button order/);

    const extra = cloneConfig(RIBBON_CONFIG);
    extra.groups[2].buttons.push({ id: "ZotWispExtra", label: "Extra", size: "normal" });
    assert.throws(() => validateRibbonConfig(extra), /protocol button order/);

    const reordered = cloneConfig(RIBBON_CONFIG);
    const first = reordered.groups[0].buttons[0];
    reordered.groups[0].buttons[0] = reordered.groups[0].buttons[1];
    reordered.groups[0].buttons[1] = first;
    assert.throws(() => validateRibbonConfig(reordered), /protocol button order/);
  });
});

describe("generateCustomUi", () => {
  it("generates static, parseable CustomUI XML for the seven buttons", () => {
    const xml = generateCustomUi(RIBBON_CONFIG);
    assert.equal(xml, generateCustomUi(RIBBON_CONFIG));
    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n/);
    assert.equal(xml.includes("imageMso"), false);
    assert.equal(xml.includes("getLabel"), false);
    assert.equal(xml.includes("getImage"), false);

    const document = parseXml(xml);
    const root = document.documentElement;
    assert.equal(root.tagName, "customUI");
    assert.equal(root.namespaceURI, "http://schemas.microsoft.com/office/2006/01/customui");
    assert.equal(root.getAttribute("onLoad"), ON_LOAD_CALLBACK);

    const tabs = document.getElementsByTagName("tab");
    assert.equal(tabs.length, 1);
    assert.equal(tabs[0].getAttribute("id"), "ZotWispTab");
    assert.equal(tabs[0].getAttribute("label"), "Zotero");

    const groups = document.getElementsByTagName("group");
    assert.deepEqual(
      [...groups].map((group) => [group.getAttribute("id"), group.getAttribute("label")]),
      [
        ["ZotWispCitationGroup", "Zotero"],
        ["ZotWispNotesGroup", "Notes"],
        ["ZotWispDocumentGroup", "Document"],
      ],
    );

    const buttons = [...document.getElementsByTagName("button")];
    assert.equal(buttons.length, 7);
    assert.deepEqual(
      buttons.map((button) => button.getAttribute("id")),
      BUTTONS.map((button) => button.id),
    );
    for (const button of buttons) {
      assert.equal(button.getAttribute("onAction"), ON_ACTION_CALLBACK);
      assert.ok(button.getAttribute("label"));
      assert.equal(button.getAttribute("image"), null);
      assert.equal(button.getAttribute("imageMso"), null);
    }
    assert.deepEqual(
      buttons.map((button) => button.getAttribute("size")),
      ["large", "large", null, null, null, null, null],
    );
  });

  it("escapes labels and attributes", () => {
    const config = cloneConfig(RIBBON_CONFIG);
    config.tab.label = 'Zotero & "Friends" <tab>';
    config.groups[0].label = "A & B";
    config.groups[0].buttons[0].label = "Cite <now> & \"then\" 'later'";
    const xml = generateCustomUi(config);
    const document = parseXml(xml);
    assert.equal(document.getElementsByTagName("tab")[0].getAttribute("label"), config.tab.label);
    assert.equal(document.getElementsByTagName("group")[0].getAttribute("label"), "A & B");
    assert.equal(
      document.getElementsByTagName("button")[0].getAttribute("label"),
      config.groups[0].buttons[0].label,
    );
  });
});
