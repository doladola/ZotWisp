// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Small CommandLineToArgvW-compatible parser used only by tests to verify
 * quoteWindowsArgument round-trips.
 *
 * @param {string} commandLine
 * @returns {string[]}
 */
export function parseWindowsCommandLine(commandLine) {
  /** @type {string[]} */
  const args = [];
  let current = "";
  let inQuotes = false;
  let hasToken = false;

  for (let index = 0; index < commandLine.length; index += 1) {
    const character = commandLine.charAt(index);
    if (character === "\\") {
      hasToken = true;
      let backslashes = 0;
      while (index < commandLine.length && commandLine.charAt(index) === "\\") {
        backslashes += 1;
        index += 1;
      }
      if (index < commandLine.length && commandLine.charAt(index) === '"') {
        current += "\\".repeat(Math.floor(backslashes / 2));
        if (backslashes % 2 === 1) {
          current += '"';
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }
      current += "\\".repeat(backslashes);
      index -= 1;
      continue;
    }
    if (character === '"') {
      hasToken = true;
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && /\s/.test(character)) {
      if (hasToken) {
        args.push(current);
        current = "";
        hasToken = false;
      }
      continue;
    }
    hasToken = true;
    current += character;
  }
  if (hasToken) {
    args.push(current);
  }
  return args;
}
