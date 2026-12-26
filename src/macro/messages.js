// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Bilingual user-facing messages. English first, Simplified Chinese second.
 */

export const MESSAGES = Object.freeze({
  NO_DOCUMENT: "Open a WPS Writer document first.\n请先在 WPS 文字中打开一个文档。",
  NO_DOCUMENT_PATH:
    "Cannot determine the active document path. Save the document and try again.\n无法确定当前文档路径，请保存文档后重试。",
  ZOTERO_NOT_FOUND:
    "Zotero was not found. Install Zotero and start it first; if Zotero is installed in a custom folder, allow WPS to inspect the standard system locations or see the troubleshooting guide.\n未找到 Zotero。请先安装并启动 Zotero；如安装在自定义目录，请在 WPS 询问时允许检查标准系统位置，或查看排障文档。",
  LAUNCH_FAILED:
    "Could not start Zotero. Make sure Zotero is installed and running, then try again.\n无法启动 Zotero。请确认 Zotero 已安装并正在运行后重试。",
});

/**
 * @param {unknown} error
 * @returns {string}
 */
export function formatLaunchFailure(error) {
  let detail = "";
  if (typeof error === "string" || typeof error === "number" || typeof error === "boolean") {
    detail = String(error);
  } else if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (/** @type {{ message?: unknown }} */ (error).message) === "string"
  ) {
    detail = /** @type {{ message: string }} */ (error).message;
  } else if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (/** @type {{ message?: unknown }} */ (error).message) === "number"
  ) {
    detail = String(/** @type {{ message: number }} */ (error).message);
  }
  detail = detail.trim();
  return detail.length > 0 ? MESSAGES.LAUNCH_FAILED + "\n" + detail : MESSAGES.LAUNCH_FAILED;
}
