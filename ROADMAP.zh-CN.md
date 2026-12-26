# ZotWisp 路线图

[English](ROADMAP.md)

ZotWisp 是一个小型、安全优先、仅面向 Windows 的 WPS 文字 Zotero 集成工具。
本路线图同时充当本地 Issue 台账：每个工作包都按可直接转为 GitHub Issue 的粒度编写。

## 产品边界

- 单个 JSA 宏模板（`ZotWisp.dotm`）加静态 CustomUI 功能区：首发提供 7 个 Zotero 操作，不含图标。
- 所有文档与引文处理均委托给 Zotero 官方 `WinWord` 集成代理完成。
- 插件内不发起网络请求，不包含遥测、自动更新、在线登录、捐赠、AI 或其他非引用功能。
- 不使用 VBA，不使用 `jsaddons` WebView 加载项。
- 按钮标签使用英文；运行时提示为中英双语。

## 工作包

### WP-1 — 仓库基线与治理（M0）

- [x] 本地 Git 仓库、`main` 分支与 GPL-3.0-or-later 许可证
- [x] Issue 表单、PR 模板、Release Notes 分类规则、Dependabot 配置
- [x] 分支与标签规则集定义
- [x] 中英双语治理文档（贡献指南、安全策略、支持说明、行为准则、路线图）

### WP-5 — 真实环境验证与 `v0.1.0` 发布（M4）

- [x] 完成插件自有路径的真实 WPS + Zotero 验证：发布 zip 安装与哈希校验、启动加载、带 7 个按钮的 `Zotero` 选项卡、无宏提示，以及真实点击后打开文档首选项对话框
- [x] 确认包含空格、中文与括号的文档路径引用正确（成功打开对话框）
- [x] 修复真实 WPS 中发现的 callable control 缺陷并添加回归测试
- [ ] 后续使用合成 Zotero 文献条目完成手工清单：完整引文/书目/样式切换/刷新/解除链接/脚注/修订模式/多文档/保存重开流程（见 `tests/e2e/RESULTS-v0.1.0.md`）
- [x] 发布分支、变更日志、附注标签 `v0.1.0`、本地发布校验与环境记录

## 待办池（1.0 之后候选）

- 在确认 WPS 12.1 可稳定渲染本地 PNG 后，为功能区按钮设计原创图标
- 可选的自托管 GitHub Actions Runner，用于 UI 自动化冒烟测试
- 若 WPS 提供可靠的语言信号，再考虑更多界面语言

## 非目标

AI 快捷入口、在线更新/登录、捐赠链接、样式商店、遥测、HTTP 集成协议、Python/Node 代理、VBA、WPS `jsaddons`，以及自动修改 Zotero 配置。
