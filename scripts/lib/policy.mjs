// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Security policy checks for the generated macro source.
 * The plugin runtime must stay offline, static, and free of dynamic code.
 */

export const FORBIDDEN_MACRO_PATTERNS = Object.freeze([
  Object.freeze({ id: "eval", description: "eval() is forbidden", pattern: /\beval\s*\(/ }),
  Object.freeze({
    id: "new-function",
    description: "new Function() is forbidden",
    pattern: /\bnew\s+Function\b/,
  }),
  Object.freeze({ id: "fetch", description: "fetch() is forbidden", pattern: /\bfetch\s*\(/ }),
  Object.freeze({
    id: "xmlhttprequest",
    description: "XMLHttpRequest is forbidden",
    pattern: /\bXMLHttpRequest\b/,
  }),
  Object.freeze({
    id: "websocket",
    description: "WebSocket is forbidden",
    pattern: /\bWebSocket\b/,
  }),
  Object.freeze({
    id: "dynamic-import",
    description: "Dynamic import() is forbidden",
    pattern: /\bimport\s*\(/,
  }),
  Object.freeze({
    id: "activex",
    description: "ActiveXObject is forbidden",
    pattern: /\bActiveXObject\b/,
  }),
  Object.freeze({
    id: "createobject",
    description: "CreateObject() automation is forbidden",
    pattern: /\bCreateObject\s*\(/,
  }),
  Object.freeze({
    id: "cmd",
    description: "cmd.exe invocation is forbidden",
    pattern: /\bcmd(?:\.exe)?\b/i,
  }),
  Object.freeze({
    id: "powershell",
    description: "PowerShell invocation is forbidden",
    pattern: /\bpowershell(?:\.exe)?\b/i,
  }),
  Object.freeze({
    id: "wscript",
    description: "Windows Script Host invocation is forbidden",
    pattern: /\bwscript(?:\.exe)?\b/i,
  }),
  Object.freeze({
    id: "mshta",
    description: "mshta invocation is forbidden",
    pattern: /\bmshta(?:\.exe)?\b/i,
  }),
  Object.freeze({
    id: "http-url",
    description: "HTTP(S) URLs are forbidden in the runtime",
    pattern: /https?:\/\//i,
  }),
]);

/**
 * @param {string} source
 * @returns {{ id: string, description: string, index: number }[]}
 */
export function findForbiddenMacroContent(source) {
  if (typeof source !== "string") {
    throw new TypeError("Macro source must be a string");
  }
  /** @type {{ id: string, description: string, index: number }[]} */
  const violations = [];
  for (const rule of FORBIDDEN_MACRO_PATTERNS) {
    const match = rule.pattern.exec(source);
    if (match) {
      violations.push({
        id: rule.id,
        description: rule.description,
        index: match.index,
      });
    }
  }
  return violations;
}
