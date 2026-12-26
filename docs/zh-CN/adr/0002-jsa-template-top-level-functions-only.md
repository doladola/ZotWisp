# ADR 0002：JSA 模板只允许顶层函数声明

- 状态：已接受（已在 WPS 文字 12.1.0.30321 验证）
- 日期：2026-12-26

## 背景

由可读 OOXML 部件合成、包含 `word/JDEData.bin`、`word/_rels/document.xml.rels` 中 `jdeExtension` 关系以及 `customUI/customUI.xml` 的 `.dotm` 可以在 WPS 中加载并显示功能区选项卡。

但 WPS JSA 启动模板的语法限制比普通脚本更严格。当 `JDEData.bin` 包含顶层可执行语句、变量初始化或函数调用时，WPS 会打开宏编辑器并提示：

```text
Project-main:第2行 第0列:
语法错误：函数外不能使用赋值表达式，变量初始化和函数调用。
```

顶层直接放置 esbuild IIFE（`"use strict"; var __zotwisp = (function(){...})();`）会触发该错误并导致功能区无法加载。

## 决策

- 宏源码只使用 ES5 兼容语法；esbuild 仅做 ESM 打包、不做语法降级，Acorn 以 `ecmaVersion: 5` 校验产物。
- 将 esbuild IIFE 放入顶层懒加载函数 `__zotwispLoad()` **内部**。顶层只保留三个函数声明：
  - `__zotwispLoad()`
  - `ZotWispOnAction(control)`
  - `rxIRibbonUI_onLoad(ribbon)`
- 运行时状态在任一回调首次调用时创建，并缓存在函数属性 `__zotwispLoad.runtime` 上，不需要顶层变量初始化。
- `scripts/lib/macro-bundle.mjs` 与 `scripts/lib/verify-dotm.mjs` 都会拒绝顶层 AST 含非 `FunctionDeclaration` 节点、或缺少加载器/回调函数的宏。

## 后果

- 生成的宏同时满足 ES5 与 WPS 模板规则；真实 WPS 测试中 Zotero 选项卡与 7 个按钮正常出现。
- 不得重新引入顶层初始化（例如改用 ESM 输出、顶层 await 等打包模式）。
- 首次点击需承担一次模块初始化开销，对如此小的运行时可以忽略。
- 宏以生成注释头开始，保持不压缩、可读。
