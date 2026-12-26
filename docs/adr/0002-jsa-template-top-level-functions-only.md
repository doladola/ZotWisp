# ADR 0002: Constrain the JSA template to top-level function declarations

- Status: Accepted (verified on WPS Writer 12.1.0.30321)
- Date: 2026-12-26

## Context

A synthetic `.dotm` built from readable OOXML parts with `word/JDEData.bin`, a `jdeExtension` relationship in `word/_rels/document.xml.rels`, and `customUI/customUI.xml` loads in WPS and renders a ribbon tab.

However, WPS JSA startup templates impose a stricter grammar than ordinary scripts. When `JDEData.bin` contains top-level executable statements, variable initialization, or function calls, WPS opens the macro editor with:

```text
Project-main:第2行 第0列:
语法错误：函数外不能使用赋值表达式，变量初始化和函数调用。
```

An esbuild IIFE (`"use strict"; var __zotwisp = (function(){...})();`) at top level triggered this error and prevented the ribbon from loading.

## Decision

- Macro source uses ES5-compatible syntax only; esbuild performs ESM bundling without syntax lowering, and Acorn at `ecmaVersion: 5` verifies the result.
- The esbuild IIFE is placed **inside** a top-level lazy loader function `__zotwispLoad()`. Only three top-level function declarations remain:
  - `__zotwispLoad()`
  - `ZotWispOnAction(control)`
  - `rxIRibbonUI_onLoad(ribbon)`
- Runtime initialization happens on the first call to either callback and is cached on `__zotwispLoad.runtime` (a function property), so no top-level variable initialization is needed.
- Both `scripts/lib/macro-bundle.mjs` and `scripts/lib/verify-dotm.mjs` reject any macro AST whose top-level body contains anything other than `FunctionDeclaration` nodes or that lacks the loader/callback functions.

## Consequences

- The generated macro is valid both as ES5 and under the WPS template rule; the real WPS test showed the Zotero tab with all seven buttons after this change.
- Top-level initialization must never be reintroduced (for example through a future bundler mode such as ESM output or top-level await).
- The first button click pays the one-time module initialization cost, which is negligible for this small runtime.
- The macro starts with a generated banner comment and remains unminified and readable.
