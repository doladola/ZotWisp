// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from "node:crypto";
import path from "node:path";
import { unzipSync } from "fflate";
import { DOMParser } from "@xmldom/xmldom";
import { parse as parseJavaScript } from "acorn";
import {
  BUTTONS,
  ON_ACTION_CALLBACK,
  ON_LOAD_CALLBACK,
  commandForControlId,
} from "../../src/shared/protocol.js";
import { findForbiddenMacroContent } from "./policy.mjs";

const CUSTOM_UI_NAMESPACE = "http://schemas.microsoft.com/office/2006/01/customui";
const OFFICE_DOCUMENT_REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument";
const CORE_PROPERTIES_REL =
  "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties";
const EXTENDED_PROPERTIES_REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties";
const CUSTOM_UI_REL = "http://schemas.microsoft.com/office/2006/relationships/ui/extensibility";
const JDE_EXTENSION_REL = "http://www.wps.cn/officeDocument/2018/jdeExtension";

export const REQUIRED_PARTS = Object.freeze([
  "[Content_Types].xml",
  "_rels/.rels",
  "docProps/core.xml",
  "docProps/app.xml",
  "word/document.xml",
  "word/_rels/document.xml.rels",
  "word/styles.xml",
  "word/settings.xml",
  "word/fontTable.xml",
  "word/webSettings.xml",
  "word/JDEData.bin",
  "customUI/customUI.xml",
]);

const EXPECTED_CONTENT_TYPES = Object.freeze({
  "/word/document.xml": "application/vnd.ms-word.template.macroEnabledTemplate.main+xml",
  "/word/styles.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml",
  "/word/settings.xml":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml",
  "/word/fontTable.xml":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml",
  "/word/webSettings.xml":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.webSettings+xml",
  "/word/JDEData.bin": "application/octet-stream",
  "/docProps/core.xml": "application/vnd.openxmlformats-package.core-properties+xml",
  "/docProps/app.xml": "application/vnd.openxmlformats-officedocument.extended-properties+xml",
  "/customUI/customUI.xml": "application/xml",
});

const EXPECTED_PACKAGE_RELATIONSHIPS = Object.freeze([
  [OFFICE_DOCUMENT_REL, "word/document.xml"],
  [CORE_PROPERTIES_REL, "docProps/core.xml"],
  [EXTENDED_PROPERTIES_REL, "docProps/app.xml"],
  [CUSTOM_UI_REL, "customUI/customUI.xml"],
]);

const EXPECTED_DOCUMENT_RELATIONSHIPS = Object.freeze([
  ["http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles", "word/styles.xml"],
  [
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings",
    "word/settings.xml",
  ],
  [
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable",
    "word/fontTable.xml",
  ],
  [
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/webSettings",
    "word/webSettings.xml",
  ],
  [JDE_EXTENSION_REL, "word/JDEData.bin"],
]);

const FORBIDDEN_CUSTOM_UI_ATTRIBUTES = new Set([
  "image",
  "imageMso",
  "getImage",
  "getLabel",
  "getScreentip",
  "getSupertip",
]);

export class DotmVerificationError extends Error {
  /**
   * @param {string[]} errors
   */
  constructor(errors) {
    super(
      `Artifact verification failed (${errors.length} issue${errors.length === 1 ? "" : "s"}):\n- ${errors.join("\n- ")}`,
    );
    this.name = "DotmVerificationError";
    this.errors = errors;
  }
}

/**
 * @param {Buffer | Uint8Array} input
 * @returns {Buffer}
 */
function toBuffer(input) {
  if (Buffer.isBuffer(input)) {
    return input;
  }
  if (input instanceof Uint8Array) {
    return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new TypeError("Expected a Buffer or Uint8Array");
}

/**
 * @param {string} name
 * @returns {boolean}
 */
function isSafePartName(name) {
  if (!name || name.includes("\\") || name.startsWith("/") || /^[A-Za-z]:/.test(name)) {
    return false;
  }
  if (name.includes("\0")) {
    return false;
  }
  return name.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

/**
 * @typedef {import("@xmldom/xmldom").Document | import("@xmldom/xmldom").Element} XmlContainer
 */

/**
 * @param {XmlContainer} container
 * @returns {import("@xmldom/xmldom").Element[]}
 */
function allElements(container) {
  const list = container.getElementsByTagName("*");
  /** @type {import("@xmldom/xmldom").Element[]} */
  const elements = [];
  for (let index = 0; index < list.length; index += 1) {
    const node = list.item(index);
    if (node && node.nodeType === 1) {
      elements.push(/** @type {import("@xmldom/xmldom").Element} */ (node));
    }
  }
  return elements;
}

/**
 * @param {import("@xmldom/xmldom").Element} element
 * @returns {string}
 */
function localNameOf(element) {
  return element.localName || element.tagName.split(":").pop() || "";
}

/**
 * @param {XmlContainer} container
 * @param {string} localName
 * @returns {import("@xmldom/xmldom").Element[]}
 */
function elementsByLocalName(container, localName) {
  return allElements(container).filter((element) => localNameOf(element) === localName);
}

/**
 * @param {string} relsPath
 * @param {string} target
 * @returns {{ resolved?: string, error?: string }}
 */
function resolveRelationshipTarget(relsPath, target) {
  if (typeof target !== "string" || target.length === 0) {
    return { error: "empty relationship target" };
  }
  if (target.includes("\\")) {
    return { error: `relationship target must use forward slashes: ${target}` };
  }
  if (
    target.startsWith("/") ||
    /^[A-Za-z][A-Za-z0-9+.-]*:/.test(target) ||
    target.startsWith("//")
  ) {
    return { error: `external or absolute relationship target: ${target}` };
  }
  const relsDirectory = path.posix.dirname(relsPath);
  const baseDirectory =
    relsDirectory === "_rels"
      ? ""
      : path.posix.dirname(relsDirectory) === "."
        ? ""
        : path.posix.dirname(relsDirectory);
  const segments = baseDirectory ? baseDirectory.split("/") : [];
  for (const segment of target.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      if (segments.length === 0) {
        return { error: `relationship target escapes the package root: ${target}` };
      }
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  if (segments.length === 0) {
    return { error: `relationship target resolves to the package root: ${target}` };
  }
  return { resolved: segments.join("/") };
}

/**
 * @param {string} relsPath
 * @param {import("@xmldom/xmldom").Document} document
 * @param {Set<string>} entryNames
 * @param {string[]} errors
 * @returns {Map<string, string>} relationship type -> resolved target (first occurrence)
 */
function validateRelationships(relsPath, document, entryNames, errors) {
  /** @type {Map<string, string>} */
  const byType = new Map();
  const seenIds = new Set();
  const relationships = elementsByLocalName(document, "Relationship");
  for (const relationship of relationships) {
    const id = relationship.getAttribute("Id") || "";
    const type = relationship.getAttribute("Type") || "";
    const target = relationship.getAttribute("Target") || "";
    const targetMode = relationship.getAttribute("TargetMode");
    const label = `${relsPath} relationship ${id || "(no id)"}`;
    if (!id || !type || !target) {
      errors.push(`${label} must have Id, Type, and Target`);
    }
    if (seenIds.has(id)) {
      errors.push(`${relsPath} has a duplicate relationship Id: ${id}`);
    }
    seenIds.add(id);
    if (targetMode) {
      errors.push(`${label} uses TargetMode="${targetMode}"; external relationships are forbidden`);
    }
    const resolution = resolveRelationshipTarget(relsPath, target);
    if (resolution.error) {
      errors.push(`${label}: ${resolution.error}`);
      continue;
    }
    const resolved = resolution.resolved || "";
    if (!entryNames.has(resolved)) {
      errors.push(`${label} points to a missing part: ${resolved}`);
    }
    if (type && !byType.has(type)) {
      byType.set(type, resolved);
    }
  }
  return byType;
}

/**
 * @param {string} name
 * @param {string} text
 * @param {string[]} errors
 * @returns {import("@xmldom/xmldom").Document | null}
 */
function parseXmlPart(name, text, errors) {
  /** @type {string[]} */
  const issues = [];
  /** @type {any} */
  let document;
  try {
    const parser = new DOMParser({
      onError: (level, message) => {
        issues.push(`${level}: ${message}`);
      },
    });
    document = parser.parseFromString(text, "text/xml");
  } catch (error) {
    errors.push(
      `${name} is not well-formed XML: ${error instanceof Error ? error.message : error}`,
    );
    return null;
  }
  if (issues.length > 0) {
    errors.push(`${name} has XML issues: ${issues.join("; ")}`);
  }
  if (!document || !document.documentElement) {
    errors.push(`${name} has no document element`);
    return null;
  }
  return document;
}

/**
 * Verify a built ZotWisp .dotm artifact using an independent ZIP reader,
 * strict XML parsing, ES5 parsing, and the security policy.
 *
 * @param {Buffer | Uint8Array} input
 * @param {{ expectedVersion?: string }} [options]
 */
export function verifyDotm(input, options = {}) {
  const buffer = toBuffer(input);
  if (buffer.length < 22 || buffer.readUInt32LE(0) !== 0x04034b50) {
    throw new DotmVerificationError([
      "ZIP archive is invalid: missing local file header signature",
    ]);
  }
  const errors = [];
  /** @type {Record<string, Uint8Array>} */
  let files;
  try {
    files = unzipSync(new Uint8Array(buffer));
  } catch (error) {
    throw new DotmVerificationError([
      `ZIP archive is invalid: ${error instanceof Error ? error.message : error}`,
    ]);
  }
  const entryNames = Object.keys(files).sort();
  const entryNameSet = new Set(entryNames);

  for (const name of entryNames) {
    if (!isSafePartName(name)) {
      errors.push(`Unsafe ZIP entry name: ${name}`);
    }
    if (/vbaProject\.bin$/i.test(name)) {
      errors.push("Artifact must not contain a VBA project");
    }
  }
  for (const required of REQUIRED_PARTS) {
    if (!entryNameSet.has(required)) {
      errors.push(`Missing required part: ${required}`);
    }
  }
  const requiredSet = new Set(REQUIRED_PARTS);
  for (const name of entryNames) {
    if (!requiredSet.has(name)) {
      errors.push(`Unexpected part: ${name}`);
    }
  }

  const decoder = new TextDecoder("utf-8", { fatal: true });
  /** @type {Map<string, string>} */
  const textParts = new Map();
  for (const name of entryNames) {
    if (name.endsWith(".xml") || name.endsWith(".rels") || name === "word/JDEData.bin") {
      try {
        textParts.set(name, decoder.decode(files[name]));
      } catch {
        errors.push(`${name} is not valid UTF-8 text`);
      }
    }
  }

  for (const name of textParts.keys()) {
    if (/\{\{[A-Z][A-Z0-9_]*\}\}/.test(textParts.get(name) || "")) {
      errors.push(`${name} contains an unresolved template token`);
    }
  }

  /** @type {Map<string, import("@xmldom/xmldom").Document>} */
  const documents = new Map();
  for (const [name, text] of textParts) {
    if (name.endsWith(".xml") || name.endsWith(".rels") || name === "word/JDEData.bin") {
      const document = parseXmlPart(name, text, errors);
      if (document) {
        documents.set(name, document);
      }
    }
  }

  // [Content_Types].xml
  const contentTypesDocument = documents.get("[Content_Types].xml");
  if (contentTypesDocument) {
    const defaults = new Map();
    const overrides = new Map();
    for (const element of elementsByLocalName(contentTypesDocument, "Default")) {
      const extension = element.getAttribute("Extension") || "";
      const contentType = element.getAttribute("ContentType") || "";
      if (!extension || !contentType) {
        errors.push("[Content_Types].xml has an incomplete Default entry");
        continue;
      }
      if (defaults.has(extension)) {
        errors.push(`[Content_Types].xml has a duplicate Default for .${extension}`);
      }
      defaults.set(extension, contentType);
    }
    for (const element of elementsByLocalName(contentTypesDocument, "Override")) {
      const partName = element.getAttribute("PartName") || "";
      const contentType = element.getAttribute("ContentType") || "";
      if (!partName.startsWith("/") || !contentType) {
        errors.push("[Content_Types].xml has an invalid Override entry");
        continue;
      }
      if (overrides.has(partName)) {
        errors.push(`[Content_Types].xml has a duplicate Override for ${partName}`);
      }
      overrides.set(partName, contentType);
      if (!entryNameSet.has(partName.slice(1))) {
        errors.push(`[Content_Types].xml Override points to a missing part: ${partName}`);
      }
    }
    for (const [partName, contentType] of Object.entries(EXPECTED_CONTENT_TYPES)) {
      if (overrides.get(partName) !== contentType) {
        errors.push(
          `[Content_Types].xml must map ${partName} to ${contentType} (found ${String(overrides.get(partName))})`,
        );
      }
    }
    for (const name of entryNames) {
      if (name === "[Content_Types].xml") {
        continue;
      }
      const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";
      if (!overrides.has("/" + name) && !defaults.has(extension)) {
        errors.push(`No content type declared for part ${name}`);
      }
    }
  }

  // Relationships
  /** @type {Map<string, Map<string, string>>} */
  const relationshipsByFile = new Map();
  for (const [name, document] of documents) {
    if (!name.endsWith(".rels")) {
      continue;
    }
    const byType = validateRelationships(name, document, entryNameSet, errors);
    relationshipsByFile.set(name, byType);
  }
  const packageRelationships = relationshipsByFile.get("_rels/.rels");
  if (!packageRelationships) {
    errors.push("Missing package relationships part _rels/.rels");
  } else {
    for (const [type, target] of EXPECTED_PACKAGE_RELATIONSHIPS) {
      if (packageRelationships.get(type) !== target) {
        errors.push(`Package relationship ${type} must target ${target}`);
      }
    }
  }
  const documentRelationships = relationshipsByFile.get("word/_rels/document.xml.rels");
  if (!documentRelationships) {
    errors.push("Missing document relationships part word/_rels/document.xml.rels");
  } else {
    for (const [type, target] of EXPECTED_DOCUMENT_RELATIONSHIPS) {
      if (documentRelationships.get(type) !== target) {
        errors.push(`Document relationship ${type} must target ${target}`);
      }
    }
  }

  // Core properties and version metadata
  const coreDocument = documents.get("docProps/core.xml");
  let detectedVersion = null;
  if (coreDocument) {
    const descriptions = elementsByLocalName(coreDocument, "description");
    const description = descriptions[0]?.textContent || "";
    const versionMatch = /ZotWisp\s+(\S+)/.exec(description);
    if (!versionMatch) {
      errors.push("docProps/core.xml description must include the ZotWisp version");
    } else {
      detectedVersion = versionMatch[1];
      if (options.expectedVersion && detectedVersion !== options.expectedVersion) {
        errors.push(
          `docProps/core.xml version ${detectedVersion} does not match expected ${options.expectedVersion}`,
        );
      }
    }
  }

  // CustomUI
  const customUiDocument = documents.get("customUI/customUI.xml");
  if (customUiDocument) {
    const customUiRoot = /** @type {import("@xmldom/xmldom").Element} */ (
      customUiDocument.documentElement
    );
    const rootName = localNameOf(customUiRoot);
    if (rootName !== "customUI" || customUiRoot.namespaceURI !== CUSTOM_UI_NAMESPACE) {
      errors.push(
        "customUI/customUI.xml root must be <customUI> in the 2006/01 CustomUI namespace",
      );
    }
    if (customUiRoot.getAttribute("onLoad") !== ON_LOAD_CALLBACK) {
      errors.push(`customUI/customUI.xml onLoad must be ${ON_LOAD_CALLBACK}`);
    }
    const rawCustomUi = textParts.get("customUI/customUI.xml") || "";
    if (/imageMso|getImage|getLabel/i.test(rawCustomUi)) {
      errors.push("customUI/customUI.xml must not use imageMso or dynamic image/label callbacks");
    }
    for (const element of allElements(customUiDocument)) {
      const attributes = element.attributes;
      for (let index = 0; index < attributes.length; index += 1) {
        const attributeName = attributes.item(index)?.name || "";
        if (FORBIDDEN_CUSTOM_UI_ATTRIBUTES.has(attributeName)) {
          errors.push(
            `customUI uses forbidden attribute ${attributeName} on <${localNameOf(element)}>`,
          );
        }
      }
    }
    const tabs = elementsByLocalName(customUiDocument, "tab");
    if (tabs.length !== 1) {
      errors.push(`customUI must define exactly one tab (found ${tabs.length})`);
    } else {
      if (!tabs[0].getAttribute("id") || !tabs[0].getAttribute("label")) {
        errors.push("customUI tab must have non-empty id and label");
      }
    }
    const groups = elementsByLocalName(customUiDocument, "group");
    if (groups.length === 0) {
      errors.push("customUI must define at least one group");
    }
    for (const group of groups) {
      if (!group.getAttribute("id") || !group.getAttribute("label")) {
        errors.push("customUI group must have non-empty id and label");
      }
    }
    const buttons = elementsByLocalName(customUiDocument, "button");
    const expectedIds = BUTTONS.map((button) => button.id);
    const actualIds = buttons.map((button) => button.getAttribute("id") || "");
    if (
      buttons.length !== expectedIds.length ||
      actualIds.some((id, index) => id !== expectedIds[index])
    ) {
      errors.push(`customUI buttons must match protocol order: ${expectedIds.join(", ")}`);
    }
    const seenButtonIds = new Set();
    for (const button of buttons) {
      const id = button.getAttribute("id") || "";
      if (!id || seenButtonIds.has(id)) {
        errors.push(`customUI button has an invalid or duplicate id: ${id}`);
      }
      seenButtonIds.add(id);
      if (!commandForControlId(id)) {
        errors.push(`customUI button id has no protocol mapping: ${id}`);
      }
      if (!button.getAttribute("label")) {
        errors.push(`customUI button ${id} must have a label`);
      }
      if (button.getAttribute("onAction") !== ON_ACTION_CALLBACK) {
        errors.push(`customUI button ${id} must use onAction="${ON_ACTION_CALLBACK}"`);
      }
      const size = button.getAttribute("size");
      if (size && size !== "large" && size !== "normal") {
        errors.push(`customUI button ${id} has unsupported size ${size}`);
      }
    }
  }

  // JDEData and macro source
  const jdeDocument = documents.get("word/JDEData.bin");
  let macroSource = "";
  if (jdeDocument) {
    const jdeRoot = /** @type {import("@xmldom/xmldom").Element} */ (jdeDocument.documentElement);
    const rootName = localNameOf(jdeRoot);
    if (rootName !== "document" || jdeRoot.getAttribute("version") !== "2.0") {
      errors.push('word/JDEData.bin root must be <document version="2.0">');
    }
    const nameElement = elementsByLocalName(jdeDocument, "name")[0];
    if (!nameElement || (nameElement.textContent || "").trim() !== "Project") {
      errors.push("word/JDEData.bin project name must be Project");
    }
    if (elementsByLocalName(jdeDocument, "property").length !== 1) {
      errors.push("word/JDEData.bin must contain exactly one <property> element");
    }
    const modules = elementsByLocalName(jdeDocument, "codemodule");
    const mainModule = modules.find(
      (module) => module.getAttribute("name") === "main" && module.getAttribute("id") === "1",
    );
    if (!mainModule || modules.length !== 1) {
      errors.push("word/JDEData.bin must contain exactly one codemodule named main with id 1");
    }
    const codeTextElement = mainModule ? elementsByLocalName(mainModule, "codetext")[0] : undefined;
    if (!codeTextElement) {
      errors.push("word/JDEData.bin is missing <codetext>");
    } else {
      macroSource = codeTextElement.textContent || "";
      if (macroSource.length === 0) {
        errors.push("word/JDEData.bin <codetext> must not be empty");
      }
    }
  }

  if (macroSource.length > 0) {
    if (options.expectedVersion && !macroSource.includes(`ZotWisp v${options.expectedVersion}`)) {
      errors.push(`Macro banner must include version ${options.expectedVersion}`);
    }
    const forbidden = findForbiddenMacroContent(macroSource);
    for (const violation of forbidden) {
      errors.push(`Macro source violates security policy: ${violation.description}`);
    }
    /** @type {any} */
    let ast = null;
    try {
      ast = parseJavaScript(macroSource, { ecmaVersion: 5, sourceType: "script" });
    } catch (error) {
      errors.push(
        `Macro source is not valid ES5: ${error instanceof Error ? error.message : error}`,
      );
    }
    if (ast) {
      const topLevelFunctions = new Set();
      for (const node of ast.body) {
        if (node.type !== "FunctionDeclaration" || !node.id) {
          errors.push(
            `Macro top-level ${node.type} is not allowed in a WPS JSA template (only function declarations)`,
          );
          continue;
        }
        topLevelFunctions.add(node.id.name);
      }
      for (const requiredName of ["__zotwispLoad", ON_ACTION_CALLBACK, ON_LOAD_CALLBACK]) {
        if (!topLevelFunctions.has(requiredName)) {
          errors.push(`Macro source is missing top-level function ${requiredName}`);
        }
      }
      if (!/\bvar\s+__zotwisp\s*=/.test(macroSource)) {
        errors.push("Macro source is missing the __zotwisp namespace");
      }
    }
  }

  if (errors.length > 0) {
    throw new DotmVerificationError(errors);
  }

  return {
    ok: true,
    version: options.expectedVersion ?? detectedVersion,
    entries: entryNames,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    macroSource,
    customUi: textParts.get("customUI/customUI.xml") || "",
  };
}
