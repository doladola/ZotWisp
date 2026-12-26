# 端到端测试

[English](README.md)

真实 WPS 文字与 Zotero 无法在 GitHub 托管 Runner 上运行，因此端到端验证采用结构化手工流程。

- 每个发布候选，以及任何修改宏运行时、功能区、构建产物或安装器的 PR（标签 `status/e2e-required`），都必须使用 [CHECKLIST.md](CHECKLIST.md)。
- 请在干净的测试配置中使用合成 Zotero 条目（例如 `Example Author (2024)`）执行。
- 禁止把姓名、用户名、机器名、真实文档路径、Zotero Profile 名称或真实文献库数据粘贴到清单、PR 评论或截图中；截图中的路径与用户名必须打码。
- 在清单顶部记录候选 `ZotWisp.dotm` 的 SHA-256 以及测试的 WPS/Zotero/Windows 版本。发布说明应注明通过的章节以及因缺少数据而未测的条件章节。
- v0.1.0 的执行记录已脱敏归档于 [RESULTS-v0.1.0.md](RESULTS-v0.1.0.md)。
- 后续自动化（带 UI 自动化的自托管 Windows Runner）是 1.0 之后的候选，不属于 v0.1 CI。
