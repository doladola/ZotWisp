# GitHub 仓库设置

[English](../github-settings.md)

本清单用于让托管仓库与 `.github/` 中提交的工作流、规则集保持一致。创建远程仓库后按此配置；本地流程已镜像同样的门禁。

## 仓库基础设置

- 默认分支：`main`；仅允许 squash merge；自动删除已合并分支；可选开启 auto-merge。
- 关闭不需要的功能：Wiki、Projects（按需保留）；启用 Issues 与私密漏洞报告。
- 仓库描述：`Minimal WPS Writer integration for Zotero using a single JSA macro template and Zotero's official WinWord agent`。
- Topics：`zotero`、`wps`、`wps-office`、`jsa`、`citation`、`word-processor`、`windows`。

## 分支与标签保护

1. 按 `CONTRIBUTING.zh-CN.md` 创建标签（`type/*`、`area/*`、`priority/*`、`status/*`、`dependencies`、`skip-changelog`）。
2. 导入或重建 `.github/rulesets/main.json` 与 `.github/rulesets/tags.json` 中的规则集。JSON 采用 GitHub Rulesets API 载荷格式；若导入对话框要求导出格式，请在 **Settings → Rules → Rulesets** 中手动重建相同规则。
3. `main` 必需检查：`verify`、`installer`、`dependency-review`、`CodeQL`；开启“合并前要求分支为最新”、线性历史、会话解决与仅 squash 合并。
4. 保护匹配 `refs/tags/v*` 的标签，禁止删除与更新。
5. 评审模式：仓库内规则集将 `required_approving_review_count` 设为 `0`，使单人维护者在全部必需检查通过后即可合并 PR。未来增加维护者时，请在同一次 PR 中把它提升为 `1`，并同步更新 `.github/rulesets/main.json`。绝不可绕过必需的状态检查。

## Actions 与供应链

- **Settings → Actions → General**：仅允许 GitHub 官方与已验证的 Marketplace Action；`GITHUB_TOKEN` 默认权限设为只读；禁止 Actions 批准 PR。
- 工作流将第三方 Action 固定到完整提交 SHA，由 Dependabot 每周更新。
- 启用 **Dependabot alerts**、**Dependabot security updates**、**Code scanning**（CodeQL）、**Secret scanning** 与 **Push protection**。
- 在 Security 中启用 **Private vulnerability reporting**。
- 建议为发布工作流创建需要审批的 `release` environment（可选；tag 推送本身已限维护者）。

## 发布工作流前提

- 发布工作流由匹配 `v*` 的 tag 触发；tag 必须等于 `v<package.json version>`。
- 发布资产：`ZotWisp.dotm`、`ZotWisp-<version>.zip`、`ZotWisp-<version>.cdx.json`、`SHA256SUMS.txt`，并为 `.dotm` 与 zip 生成构建来源证明。
- 使用 `.github/release.yml` 分类并通过 `gh release create --generate-notes` 自动生成 Release Notes。

## 校验命令

```powershell
# 安装并以仓库管理员身份登录 GitHub CLI 后：
gh label create type/bug --color d73a4a --description "Defect"
gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/main.json
gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/tags.json
```

如 GitHub Rulesets API 字段发生变化，请同步调整规则集载荷并在发布 PR 中记录。
