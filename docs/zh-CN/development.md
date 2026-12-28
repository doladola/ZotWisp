# 开发指南

[English](../development.md)

## 环境要求

- Windows 10/11（本地与 CI 的 `windows-latest` 均在此环境运行）。
- Node.js 24 LTS（见 `.nvmrc`）与 npm 11+。
- PowerShell 7（`pwsh`）与 Windows PowerShell 5.1，用于安装器检查。
- Pester 5.5+ 与 PSScriptAnalyzer（开发时安装到 CurrentUser）。
- 可选：WPS 文字 12.1+ 与 Zotero 桌面版 9.x/11.x，用于手工 E2E。

```powershell
npm ci
npm run ci
```

## 常用命令

| 命令                                      | 用途                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run format` / `npm run format:check` | 应用 / 校验 Prettier 格式（中英文 Markdown、JS/MJS、YAML、JSON）。                 |
| `npm run lint`                            | ESLint 9 flat config；对宏源码强制安全规则（`no-eval`、禁用全局对象、受限语法）。  |
| `npm run typecheck`                       | 使用 `tsc --noEmit` 与严格 `checkJs` 检查运行时与构建代码。                        |
| `npm run test:unit`                       | Node 内置测试运行器执行单元测试。                                                  |
| `npm run test:coverage`                   | 带 V8 覆盖率阈值的单元测试（行/函数 ≥95%，分支 ≥90%，仅统计 `src/**`）。           |
| `npm test`                                | 单元 + 契约 + 产物测试（包含 VM 沙箱中执行最终宏）。                               |
| `npm run build`                           | 打包宏并生成 `dist\ZotWisp.dotm`；写入前自检。                                     |
| `npm run verify`                          | 按 `package.json` 版本独立校验 `dist\ZotWisp.dotm`。                               |
| `npm run package:release`                 | 在 `dist\release` 生成发布 zip、CycloneDX SBOM 与 SHA-256 校验和。                 |
| `npm run release:prepare -- <version>`    | 在 `CHANGELOG.md` 添加对应章节后，更新 `package.json` / `package-lock.json` 版本。 |
| `npm run audit:privacy`                   | 扫描 Git 跟踪的文本文件，检查具体用户目录、邮箱与密钥模式。                        |
| `npm run ci`                              | 本地 CI 镜像：格式检查、Lint、类型检查、隐私审计、覆盖率、测试、构建、校验、打包。 |

PowerShell 安装器检查：

```powershell
Import-Module Pester -MinimumVersion 5.5.0
Invoke-ScriptAnalyzer -Path scripts -Recurse -Severity Warning, Error
Invoke-Pester -Path tests\pester -Output Detailed -CI
```

## 仓库结构

```text
src/shared/protocol.js          命令与按钮契约
src/macro/                      运行时模块（ES5 语法，ESM 打包）
src/ribbon/ribbon.config.mjs    静态功能区、标签与大小
src/template/                   可读 OOXML 部件（无二进制基座模板）
scripts/lib/                    构建、校验、打包、隐私扫描辅助模块
scripts/*.mjs                   CLI 入口
scripts/install.ps1             用户安装脚本（PS 5.1+，中英双语输出）
scripts/uninstall.ps1           用户卸载脚本
tests/unit/                     纯单元测试
tests/contract/                 功能区与协议契约测试
tests/artifact/                 产物、校验器、打包与 VM 测试
tests/pester/                   安装/卸载脚本测试
tests/e2e/                      手工验收清单
docs/                           中英双语架构/开发/测试/发布/ADR 文档
```

## 编码规范

- 运行时/构建源码为现代 ESM JavaScript，JSDoc 类型由 `tsc --checkJs` 严格检查；测试为 `.mjs`，运行于 `node:test`。
- 宏运行时文件（`src/shared`、`src/macro`）必须保持 ES5 语法：`var`、`function`，不使用 class、箭头函数、默认参数、无绑定 catch、`const`/`let`、`?.`/`??`/展开运算符。esbuild 只负责模块打包，Acorn 负责拒绝非 ES5 产物。
- **WPS 模板规则**：宏代码顶层只允许函数声明。所有初始化都由 `scripts/lib/macro-bundle.mjs` 生成的懒加载函数负责；`verifyDotm` 会强制该规则。
- 只有 `src/macro/jsa-host.js` 可以引用 WPS 全局对象；ESLint 仅对该文件声明这些全局。
- 中英双语提示集中在 `src/macro/messages.js`；文档改动必须同步更新英文与简体中文版本。
- 宏代码严禁加入 `eval`、`new Function`、网络 API、`cmd.exe`、PowerShell、ActiveX、`CreateObject` 或外部 COM 自动化；`scripts/lib/policy.mjs` 是统一执行点。
- ZIP 只能由 `scripts/lib/zip.mjs` 生成（固定时间戳、正斜杠路径、无 extra 字段），以保证可复现构建。
- PowerShell 脚本必须兼容 Windows PowerShell 5.1 与 PowerShell 7，保持 UTF-8 BOM + CRLF，通过 PSScriptAnalyzer Warning/Error 检查，且绝不自动修改注册表或 Zotero 配置。

## 新增或修改功能区按钮

1. 更新 `src/shared/protocol.js` 中的 `BUTTONS`/`COMMANDS` 与 `COMMAND_BY_CONTROL_ID`。
2. 更新 `src/ribbon/ribbon.config.mjs` 的分组与按钮；生成器要求与协议顺序完全一致。
3. CustomUI 保持静态：在 WPS 实测并记录 ADR 之前，不使用 `imageMso` 或动态 `getLabel`/`getImage`。
4. 仅在包结构变化时更新 `EXPECTED_CONTENT_TYPES` 与必需关系。
5. 执行 `npm test`、`npm run build`、`npm run verify`，并完成 WPS E2E 清单。

## 手工 WPS 冒烟检查

- 替换 `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` 前先彻底关闭 WPS。没有可见窗口的后台 `wps.exe` 属于 WPS 云服务辅助进程，安装器会忽略它们，也不会阻塞安装。
- 若在模板加载时强制结束 WPS，WPS 可能把模板路径写入 `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls` 并停止加载。关闭 WPS 后先导出备份该注册表键，再删除指向 `...\startup\ZotWisp.dotm` 的值。测试时尽量正常关闭 WPS。
- 宏编辑器出现“语法错误：函数外不能使用赋值表达式，变量初始化和函数调用”，说明 `JDEData.bin` 混入了顶层可执行代码；请修复打包器，不要手改生成宏。
- 只有在测试非默认 Zotero 路径时，WPS 才可能询问是否允许加载 `kernel32.dll` / `advapi32.dll`（标准路径不触发 `ffi`）。

## 本地与 GitHub 流程

项目先在本地 Git 流程下研发；GitHub 模板、规则集与工作流保持就绪，待远程仓库启用。

1. 本地用 `ROADMAP.md` 中的工作包跟踪每项改动，有远程仓库后对应 GitHub Issue。先写清范围、验收标准与测试计划。
2. 从 `main` 切出 `feat/<id>-slug`、`fix/<id>-slug`、`docs/`、`test/`、`chore/`、`ci/` 或 `release/vX.Y.Z`。
3. 提交使用 Conventional Commits，例如 `fix(macro): handle trailing slash in document path`。
4. 行为变更先补失败测试再通过，并同步更新双语文档。
5. 运行 `npm run ci`；涉及运行时、功能区、构建或安装器时执行 `tests/e2e/CHECKLIST.md`。
6. 本地使用 `git merge --no-ff`，合并提交正文采用 PR 模板结构（Summary / Changes / Tests / Refs / Risk）。在 GitHub 上使用 PR 模板，通过必需检查（单人维护者规则集下评审可选）后 squash 合并。
7. 发布流程见 [docs/zh-CN/release.md](release.md)。

## 隐私规则

- 禁止提交姓名、个人邮箱、机器名、具体的 `C:\Users\<name>` 路径、Zotero Profile 名称、真实文献库条目或未脱敏截图。
- 使用占位符：`%APPDATA%`、`%ProgramFiles%`、`C:\Users\<name>`，以及 `Example Author (2024)` 这类合成条目。
- `npm run audit:privacy` 扫描 Git 跟踪文本文件，发现具体用户目录、邮箱、私钥与 token 形态字符串即失败；只报告文件/行号/规则，不回显敏感值。
- 单元测试中的假邮箱/路径应在运行时拼接，避免测试源码本身被扫描器命中。

## 工具链说明

- Node 24 内置测试运行器与 `--test-coverage-*` 阈值，无需 Jest/Vitest。
- esbuild 只负责打包，不负责语法降级；宏源码必须保持 ES5。
- `fflate` 是供校验器与测试使用的独立 ZIP 读取库；构建本身使用项目自有的确定性 ZIP 写入器。
- `@xmldom/xmldom` 0.9 使用 `onError` 并在致命 XML 错误时抛出 `ParseError`；`verifyDotm` 将其视为校验失败。
- GitHub Actions 固定到提交 SHA，由 Dependabot 每周更新固定。详见 [github-settings.md](github-settings.md)。
