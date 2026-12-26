// SPDX-License-Identifier: GPL-3.0-or-later
import { BUTTONS, ON_ACTION_CALLBACK, ON_LOAD_CALLBACK } from "../../src/shared/protocol.js";

const CUSTOM_UI_NAMESPACE = "http://schemas.microsoft.com/office/2006/01/customui";
const ALLOWED_BUTTON_KEYS = new Set(["id", "label", "size"]);
const ALLOWED_SIZES = new Set(["large", "normal"]);

/**
 * @param {unknown} value
 * @returns {string}
 */
function escapeXmlAttribute(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {string}
 */
function requireText(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value;
}

/**
 * Validate the ribbon configuration against the shared protocol contract.
 *
 * @param {any} config
 */
export function validateRibbonConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("Ribbon config must be an object");
  }
  if (config.onAction !== ON_ACTION_CALLBACK) {
    throw new Error(`Ribbon onAction must equal ${ON_ACTION_CALLBACK}`);
  }
  if (config.onLoad !== ON_LOAD_CALLBACK) {
    throw new Error(`Ribbon onLoad must equal ${ON_LOAD_CALLBACK}`);
  }
  const tab = config.tab;
  if (!tab || typeof tab !== "object") {
    throw new Error("Ribbon config requires a tab");
  }
  requireText(tab.id, "Tab id");
  requireText(tab.label, "Tab label");
  if (!Array.isArray(config.groups) || config.groups.length === 0) {
    throw new Error("Ribbon config requires at least one group");
  }

  const seenControlIds = new Set();
  seenControlIds.add(tab.id);
  const seenButtons = [];
  for (let groupIndex = 0; groupIndex < config.groups.length; groupIndex += 1) {
    const group = config.groups[groupIndex];
    if (!group || typeof group !== "object") {
      throw new Error(`Group ${groupIndex} must be an object`);
    }
    const groupId = requireText(group.id, `Group ${groupIndex} id`);
    if (seenControlIds.has(groupId)) {
      throw new Error(`Duplicate ribbon control id: ${groupId}`);
    }
    seenControlIds.add(groupId);
    requireText(group.label, `Group ${groupId} label`);
    if (!Array.isArray(group.buttons) || group.buttons.length === 0) {
      throw new Error(`Group ${groupId} requires at least one button`);
    }
    for (const button of group.buttons) {
      if (!button || typeof button !== "object") {
        throw new Error(`Group ${groupId} contains an invalid button`);
      }
      for (const key of Object.keys(button)) {
        if (!ALLOWED_BUTTON_KEYS.has(key)) {
          throw new Error(`Unsupported button property "${key}" on ${button.id ?? "unknown"}`);
        }
      }
      const buttonId = requireText(button.id, `Button id in ${groupId}`);
      requireText(button.label, `Button ${buttonId} label`);
      const size = button.size === undefined ? "normal" : button.size;
      if (!ALLOWED_SIZES.has(size)) {
        throw new Error(`Button ${buttonId} has unsupported size "${String(size)}"`);
      }
      if (seenControlIds.has(buttonId)) {
        throw new Error(`Duplicate ribbon control id: ${buttonId}`);
      }
      seenControlIds.add(buttonId);
      seenButtons.push(buttonId);
    }
  }

  const expectedButtonIds = BUTTONS.map((button) => button.id);
  if (
    seenButtons.length !== expectedButtonIds.length ||
    seenButtons.some((id, index) => id !== expectedButtonIds[index])
  ) {
    throw new Error(
      `Ribbon buttons must match the protocol button order exactly: ${expectedButtonIds.join(", ")}`,
    );
  }
}

/**
 * Generate the static CustomUI XML for the Zotero ribbon tab.
 *
 * @param {any} config
 * @returns {string}
 */
export function generateCustomUi(config) {
  validateRibbonConfig(config);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<customUI xmlns="${CUSTOM_UI_NAMESPACE}" onLoad="${escapeXmlAttribute(config.onLoad)}">`,
    "  <ribbon>",
    "    <tabs>",
    `      <tab id="${escapeXmlAttribute(config.tab.id)}" label="${escapeXmlAttribute(config.tab.label)}">`,
  ];
  for (const group of config.groups) {
    lines.push(
      `        <group id="${escapeXmlAttribute(group.id)}" label="${escapeXmlAttribute(group.label)}">`,
    );
    for (const button of group.buttons) {
      const size = button.size === undefined ? "normal" : button.size;
      const sizeAttribute = size === "large" ? ' size="large"' : "";
      lines.push(
        `          <button id="${escapeXmlAttribute(button.id)}" label="${escapeXmlAttribute(button.label)}"${sizeAttribute} onAction="${escapeXmlAttribute(config.onAction)}"/>`,
      );
    }
    lines.push("        </group>");
  }
  lines.push("      </tab>", "    </tabs>", "  </ribbon>", "</customUI>", "");
  return lines.join("\n");
}
