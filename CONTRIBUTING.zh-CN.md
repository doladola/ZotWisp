# 为 ZotWisp 做贡献

[English](CONTRIBUTING.md)

感谢你帮助改进 ZotWisp。本项目重视小而易审计的改动、可复现构建与隐私保护。

## 基本规则

- 请先阅读 [ROADMAP.zh-CN.md](ROADMAP.zh-CN.md) 中的产品边界。插件内的网络访问、遥测、自动更新、在线登录、VBA、`jsaddons` 与非引用功能均不在范围内。
- 禁止提交个人信息：真实姓名、个人邮箱、机器名、用户目录绝对路径、Zotero Profile 名称、真实文献库条目或未脱敏截图。请使用 `%APPDATA%`、`%ProgramFiles%` 等占位符，以及 `Example Author (2024)` 这类合成条目。
- 安全问题不要公开提 Issue，请按 [SECURITY.zh-CN.md](SECURITY.zh-CN.md) 私下报告。
- 提交贡献即表示你同意以 GPL-3.0-or-later 许可发布你的贡献。

## 开发环境

- Windows 10/11（运行时目标为 Windows 版 WPS 文字；构建与单元测试在本地和 CI 的 `windows-latest` 上运行）。
- Node.js 24 LTS（见 `.nvmrc`）与 npm。
- 开发使用 PowerShell 7；安装脚本必须兼容 Windows PowerShell 5.1。
- 真实 WPS 文字 12.x 与 Zotero 11.x（或 9.x），仅用于手工 E2E。

```powershell
npm ci
npm run ci
```

## 本地与 GitHub 流程

项目通过托管在 GitHub 的 Issue、分支与 Pull Request 研发；本地流程镜像同样的门禁。

1. **台账项**：每个改动都对应一个 GitHub Issue 或 `ROADMAP.md` 中的工作包。编码前先写清问题、范围、验收标准与测试计划。
2. **分支**：从最新的 `main` 切出 `feat/<id>-slug`、`fix/<id>-slug`、`docs/`、`test/`、`chore/`、`ci/` 或 `release/vX.Y.Z`。
3. **提交**：遵循 [Conventional Commits](https://www.conventionalcommits.org/)，例如 `feat(macro): map refresh button to refresh command`。每个提交应便于评审，行为变更必须带测试。
4. **本地校验**：运行 `npm run ci`；涉及宏、功能区、构建或安装器的改动还必须完成手工 E2E 清单。
5. **评审边界**：本地使用 `git merge --no-ff`，合并提交正文采用 PR 模板结构（Summary / Changes / Tests / Refs / Risk）。在 GitHub 上使用 PR 模板，等待必需检查通过（单人维护者规则集下评审可选）后 squash 合并。
6. **发布**：遵循 [docs/zh-CN/release.md](docs/zh-CN/release.md)。

## 编码规范

- 源码为现代 ESM JavaScript，使用 JSDoc 类型并由 `tsc --checkJs` 严格检查。
- 宏代码必须保持 ES5 安全：不使用 `class`、`async`、生成器、展开运算符、可选链等会产生复杂降级的语法。构建结束后会用 Acorn 以 `ecmaVersion: 5` 重新解析最终宏。
- 宏代码必须可读、不压缩，严禁 `eval`、`new Function`、网络 API、`cmd.exe`、PowerShell 或写注册表。
- 只有 `src/macro/jsa-host.js` 可以接触 WPS 全局对象（`Application`、`Shell`、`alert`、`ffi`）；其余运行时逻辑保持纯净并通过依赖注入访问宿主。
- 用户可见提示集中在 `src/macro/messages.js`，使用中英双语字符串。
- 遵循 Prettier 与 ESLint 默认规则；运行 `npm run format`、`npm run lint`、`npm run typecheck`。
- 文档改动必须同步更新英文与简体中文版本。中文镜像位于 `*.zh-CN.md` 或 `docs/zh-CN/`。

## 测试

- 测试运行器：Node 内置 `node:test`，CI 强制执行覆盖率阈值。
- 分层：单元测试（`tests/unit`）、契约测试（`tests/contract`）、产物测试（`tests/artifact`）、PowerShell 测试（`tests/pester`）、手工 E2E（`tests/e2e/CHECKLIST.md`）。
- 行为变更必须先有失败测试再通过测试；产物改动必须保持哈希可复现。

## PR 检查清单

使用 `.github/PULL_REQUEST_TEMPLATE.md`。PR 标题遵循 Conventional Commits。运行时、功能区、构建或安装器改动请加 `status/e2e-required` 标签，并附脱敏 E2E 记录。

## 标签

`type/bug`、`type/feature`、`type/docs`、`type/chore`、`type/release`、`area/macro`、`area/build`、`area/installer`、`area/ci`、`area/docs`、`area/release`、`priority/p0`、`priority/p1`、`priority/p2`、`priority/p3`、`status/needs-triage`、`status/needs-info`、`status/blocked`、`status/e2e-required`、`dependencies`、`skip-changelog`。
