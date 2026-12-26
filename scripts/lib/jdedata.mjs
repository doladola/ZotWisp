// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Generate word/JDEData.bin, the UTF-8 XML document used by WPS JSA projects.
 * Shape verified against WPS Writer 12.1 with a synthetic template.
 */

/**
 * XML 1.0 forbids most C0 control characters.
 * @param {string} value
 * @returns {boolean}
 */
function hasInvalidXmlCharacters(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
      return true;
    }
  }
  return false;
}

/**
 * @param {string} value
 * @returns {string}
 */
export function escapeXmlText(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * @param {string} value
 * @returns {string}
 */
export function escapeXmlAttribute(value) {
  return escapeXmlText(value).replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

/**
 * @param {{
 *   source: string,
 *   projectName?: string,
 *   moduleName?: string,
 *   password?: string,
 * }} options
 * @returns {string}
 */
export function generateJdeData(options) {
  if (!options || typeof options !== "object") {
    throw new TypeError("JDEData options are required");
  }
  const source = options.source;
  if (typeof source !== "string" || source.length === 0) {
    throw new TypeError("JDEData source must be a non-empty string");
  }
  if (hasInvalidXmlCharacters(source)) {
    throw new RangeError("JDEData source contains characters that are invalid in XML 1.0");
  }
  const projectName = options.projectName ?? "Project";
  const moduleName = options.moduleName ?? "main";
  const password = options.password ?? "";
  if (typeof projectName !== "string" || projectName.length === 0) {
    throw new TypeError("JDEData projectName must be a non-empty string");
  }
  if (typeof moduleName !== "string" || moduleName.length === 0) {
    throw new TypeError("JDEData moduleName must be a non-empty string");
  }
  if (typeof password !== "string") {
    throw new TypeError("JDEData password must be a string");
  }
  if (hasInvalidXmlCharacters(projectName) || hasInvalidXmlCharacters(moduleName)) {
    throw new RangeError("JDEData metadata contains characters that are invalid in XML 1.0");
  }

  return [
    '<?xml version="1.0" encoding="UTF-8" ?>',
    '<document version="2.0">',
    `    <name>${escapeXmlText(projectName)}</name>`,
    `    <property desc="" lock="false" password="${escapeXmlAttribute(password)}" />`,
    "    <activemodule>1</activemodule>",
    `    <codemodule name="${escapeXmlAttribute(moduleName)}" id="1">`,
    '        <window cursorpos="0" actived="true" visible="true" />',
    `        <codetext>${escapeXmlText(source)}</codetext>`,
    "    </codemodule>",
    "    <functionsdata />",
    "</document>",
    "",
  ].join("\n");
}
