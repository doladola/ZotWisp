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

### WP-2 — 宏运行时与宿主仿真（M1）

- [ ] JSA 能力探针：`ffi` 文件/注册表/环境变量探测，以及合成 OOXML 模板在真实 WPS 中的加载
- [ ] 共享协议模块：7 个命令、控件 ID、回调名、模板版本 `1`
- [ ] 对齐官方 VBA 行为的 Windows 参数引用与文档路径解析
- [ ] Zotero 定位器：环境变量覆盖、App Paths 与 Zotero 安装注册表键、常见路径
- [ ] 控制器：注入宿主、双语提示、结构化结果、完整错误处理
- [ ] 面向 `Application`、`Shell`、`alert`、`ffi` 的 JSA 宿主适配层
- [ ] 单元测试、契约测试与基于 VM 的宿主仿真测试，并设置覆盖率阈值

### WP-3 — 确定性 `.dotm` 构建与产物校验（M2）

- [ ] 以可读文本编写的 OOXML 模板源（不依赖二进制基座模板）
- [ ] 使用 esbuild 打包 ES5 宏、生成顶层全局回调包装、进行 ES5 二次解析
- [ ] CustomUI 生成器与 `JDEData.bin` 生成器
- [ ] 固定时间戳并带 CRC 校验的确定性 ZIP 写入器
- [ ] 独立产物校验器：结构、XML、关系表、Content-Types、禁用项与可复现性
- [ ] 包含连续两次构建哈希一致断言的产物测试

### WP-4 — 安装器、自动化与文档（M3）

- [ ] PowerShell 安装与卸载脚本，含冲突检测与哈希校验
- [ ] Pester 测试套件（PowerShell 5.1 与 7）及 PSScriptAnalyzer 配置
- [ ] GitHub Actions：`ci.yml`、`release.yml`、`codeql.yml`、`dependency-review.yml`
- [ ] 中英双语 README、架构、开发、测试、发布与排障文档
- [ ] 架构决策记录（ADR）
- [ ] 发布打包脚本：zip、校验和、SBOM、构建来源证明

### WP-5 — 真实环境验证与 `v0.1.0` 发布（M4）

- [ ] 在候选产物上执行真实 WPS 文字 + Zotero 手工 E2E 清单
- [ ] 确认启动目录自动加载、功能区出现 7 个按钮的 `Zotero` 选项卡、默认设置下不弹宏提示
- [ ] 确认引文、书目、文档首选项、样式切换、刷新与解除链接流程
- [ ] 确认边界场景：脚注引用、修订模式、多文档、保存重开
- [ ] 发布 PR、变更日志、附注标签 `v0.1.0` 与本地发布校验

## 待办池（1.0 之后候选）

- 在确认 WPS 12.1 可稳定渲染本地 PNG 后，为功能区按钮设计原创图标
- 可选的自托管 GitHub Actions Runner，用于 UI 自动化冒烟测试
- 若 WPS 提供可靠的语言信号，再考虑更多界面语言

## 非目标

AI 快捷入口、在线更新/登录、捐赠链接、样式商店、遥测、HTTP 集成协议、Python/Node 代理、VBA、WPS `jsaddons`，以及自动修改 Zotero 配置。
