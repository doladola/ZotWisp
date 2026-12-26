# 测试策略

[English](../testing.md)

## 分层验证

| 层级       | 位置                     | 工具                                                                         | 证明内容                                                                                                                                                                              | 门禁                                             |
| ---------- | ------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 单元测试   | `tests/unit/`            | `node:test`                                                                  | 协议映射、Windows 参数引用、路径解析、定位顺序/回退、控制器分支、双语提示、注入替身的 JSA 宿主适配器、ZIP 写入器、JDEData XML 往返、CustomUI 生成器、安全策略、隐私扫描器、发布准备。 | CI 覆盖率阈值                                    |
| 契约测试   | `tests/contract/`        | `node:test`                                                                  | 功能区配置与协议共享完全一致的按钮 ID、顺序、命令与回调名。                                                                                                                           | CI                                               |
| 产物测试   | `tests/artifact/`        | `node:test` + fflate + xmldom + Acorn                                        | 确定性构建、独立校验成功、篡改矩阵、发布 zip/SBOM/校验和、CLI 脚本，以及在类 WPS 的 Node `vm` 沙箱中执行最终宏。                                                                      | CI                                               |
| PowerShell | `tests/pester/`          | Pester 5.5+，PowerShell 7 与 Windows PowerShell 5.1                          | 安装器哈希校验、幂等安装、冲突阻断/备份/忽略、jsaddons 检测、`-WhatIf`、卸载器文件保留与锁文件清理。                                                                                  | CI `installer` 任务（`pwsh`、`powershell` 矩阵） |
| 静态检查   | 全仓库                   | ESLint、Prettier、`tsc --checkJs`、`npm run audit:privacy`、PSScriptAnalyzer | 格式、严格类型、禁用运行时 API、个人信息/密钥泄漏、PowerShell 规范。                                                                                                                  | CI                                               |
| 手工 E2E   | `tests/e2e/CHECKLIST.md` | 真实 WPS 文字 + Zotero + 合成文档/文献库                                     | WPS 模板加载、功能区渲染、Zotero 对话框、文档域、样式切换、刷新/解除链接、脚注、修订模式、多文档、保存重开。                                                                          | 打 tag 前在发布 PR 上必须执行                    |

托管 GitHub Runner 无法运行 WPS 与 Zotero，因此手工清单是硬性发布门禁。自托管 Runner 自动化列为 1.0 之后的候选，不属于 v0.1 CI。

## 命令

```powershell
npm run test:unit
npm run test:coverage
npm test                 # 单元 + 契约 + 产物
npm run lint
npm run typecheck
npm run format:check
npm run audit:privacy
npm run build
npm run verify
npm run package:release

# PowerShell 检查（需要 Pester >= 5.5 与 PSScriptAnalyzer）
Invoke-ScriptAnalyzer -Path scripts -Recurse -Severity Warning, Error
Invoke-Pester -Path tests\pester -Output Detailed -CI
```

## 覆盖率策略

- `npm run test:coverage` 只统计 `src/**`，阈值：行 ≥95%、分支 ≥90%、函数 ≥95%。
- 当前行覆盖率超过 99%、分支覆盖率超过 97%；新增纯模块应保持 100% 函数覆盖率。
- `src/macro/jsa-host.js` 通过注入运行时替身测试（不使用 mock 库），覆盖 FFI 拒绝、本机调用抛错以及失败缓存。
- `src/macro/controller.js`、`locator.js`、`windows.js`、`command.js`、`messages.js` 均为纯逻辑并覆盖所有分支。
- 产物测试还会在 `vm` 沙箱中用假的 `Application`、`FileSystem`、`Shell`、`alert` 执行生成的宏，覆盖懒加载、缓存、7 个按钮、无文档、无 Zotero（无 ffi）、Shell 异常以及未保存文档名。

## `tests/artifact/verify.test.mjs` 篡改矩阵

`verifyDotm` 会针对故意破坏的包进行测试：垃圾 ZIP、缺少/多余部件、VBA 载荷、路径穿越条目名、畸形 XML、错误/缺失的 Content-Types、缺失的 Override 目标、外部/越界/重复/不完整关系、缺失 `jdeExtension`、按钮缺失/多余/乱序、错误 `onAction`/`onLoad`、`imageMso`/`getLabel` 属性、非法大小/标签、错误工程/模块名、被禁宏 API、顶层变量、非 ES5 语法、缺失回调、空/无法解析的 `JDEData.bin`、未替换 `{{VERSION}}`、缺失/不匹配版本元数据与版本不匹配。

## 手工 E2E 流程

1. 使用 PR CI 产物（或本地 `npm run build` 产物）作为候选，并记录 SHA-256。
2. 准备干净的 Windows 测试账户或快照：WPS 文字无 VBA、无旧加载项；Word 启动目录无 `Zotero.dotm`；`%APPDATA%\kingsoft\wps\jsaddons` 无 Zotero 条目；Zotero 运行中且库中只有合成条目。
3. 用发布候选 zip 中的安装器安装；安装前彻底关闭 WPS。
4. 逐项执行 [tests/e2e/CHECKLIST.md](../../tests/e2e/CHECKLIST.md)。
5. 在发布 PR 附上脱敏结果摘要：WPS 版本/版本类型、Zotero 版本、Windows 版本、产物 SHA-256、各部分 PASS/FAIL 以及删除个人路径/用户名后的截图。禁止附真实文献库数据。
6. 任何运行时、功能区或安装器改动都必须在其 PR 上执行同一清单（`status/e2e-required`）。

## 调试提示

- `npm run build && npm run verify` 会打印部件列表与 SHA-256；可用 `tar -tf dist\ZotWisp.dotm` 对照。
- `scripts/lib/...` 均为 ESM 模块，可通过 `node --input-type=module -e ...` 导入进行定向调试。
- VM 沙箱测试（`tests/artifact/macro-vm.test.mjs`）是在不启动 WPS 的情况下复现回调/引用问题的最快方式。
- 无法在沙箱中复现的真实 WPS 行为（功能区渲染、宏编辑器错误、崩溃保护）记录在 [排障文档](troubleshooting.md)。
