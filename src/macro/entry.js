// SPDX-License-Identifier: GPL-3.0-or-later
import { createController } from "./controller.js";
import { createJsaHost } from "./jsa-host.js";

// Names must match ON_ACTION_CALLBACK and ON_LOAD_CALLBACK in protocol.js.
// The build wraps these exports into top-level ES5 function declarations
// so WPS CustomUI callbacks can resolve them globally.
const controller = createController(createJsaHost());

/**
 * @param {{ id?: unknown } | null | undefined} control
 */
export function ZotWispOnAction(control) {
  return controller.handleAction(control);
}

/**
 * @param {unknown} [_ribbon]
 */
export function rxIRibbonUI_onLoad(_ribbon) {
  // WPS calls onLoad when the ribbon is created. No state is needed.
}
