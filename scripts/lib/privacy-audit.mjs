// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Privacy and secret scanners for tracked text files.
 * Results intentionally omit the matched secrets; only file, line, and rule id
 * are reported so CI logs never echo sensitive values.
 */

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const USER_PATH_PATTERN = /[A-Za-z]:\\Users\\([^\\\s"'<>|]+)/gi;
const ALLOWED_USER_DIRECTORIES = new Set([
  "public",
  "default",
  "default user",
  "all users",
  "example",
  "user",
  "runneradmin",
]);

export const SECRET_PATTERNS = Object.freeze([
  Object.freeze({
    id: "private-key",
    description: "Private key material",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  }),
  Object.freeze({
    id: "github-token",
    description: "GitHub personal access token",
    pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  }),
  Object.freeze({
    id: "aws-access-key",
    description: "AWS access key id",
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
  }),
  Object.freeze({
    id: "slack-token",
    description: "Slack token",
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  }),
]);

/**
 * @param {string} userDirectoryName
 * @returns {boolean}
 */
function isAllowedUserDirectory(userDirectoryName) {
  if (userDirectoryName.startsWith("<") && userDirectoryName.endsWith(">")) {
    return true;
  }
  if (userDirectoryName.startsWith("%") && userDirectoryName.endsWith("%")) {
    return true;
  }
  return ALLOWED_USER_DIRECTORIES.has(userDirectoryName.toLowerCase());
}

/**
 * @param {string} text
 * @returns {{ line: number, rule: string, description: string }[]}
 */
export function scanTextForPrivacy(text) {
  /** @type {{ line: number, rule: string, description: string }[]} */
  const findings = [];
  if (typeof text !== "string" || text.length === 0) {
    return findings;
  }
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(line)) {
      findings.push({ line: lineNumber, rule: "private-key", description: "Private key material" });
    }
    for (const rule of SECRET_PATTERNS) {
      if (rule.id === "private-key") {
        continue;
      }
      if (rule.pattern.test(line)) {
        findings.push({ line: lineNumber, rule: rule.id, description: rule.description });
      }
    }
    if (EMAIL_PATTERN.test(line)) {
      findings.push({
        line: lineNumber,
        rule: "email-address",
        description: "Concrete email address",
      });
    }
    EMAIL_PATTERN.lastIndex = 0;
    for (const match of line.matchAll(USER_PATH_PATTERN)) {
      const userDirectoryName = match[1];
      if (!isAllowedUserDirectory(userDirectoryName)) {
        findings.push({
          line: lineNumber,
          rule: "user-profile-path",
          description: "Concrete user profile directory in an absolute path",
        });
      }
    }
  }
  return findings;
}
