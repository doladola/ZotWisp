# 发布指南

[English](../release.md)

ZotWisp 使用语义化版本（`MAJOR.MINOR.PATCH`，可选 `-prerelease`）。发布通过发布 PR 准备，并通过推送附注标签触发自动发布。无需 PAT 或第三方发布机器人。

## 版本规则

- **MAJOR**：不兼容的运行时、安装器或协议改动。
- **MINOR**：向后兼容的新用户功能（例如图标、新操作）。
- **PATCH**：缺陷修复、影响发布模板的文档/工具更新、安全修复。
- 预发布使用 `X.Y.Z-rc.N`；标签含 `-` 时发布工作流会将 GitHub Release 标记为预发布。

## 发布清单

1. 确认里程碑及关联 Issue 全部完成，`main` 全绿。
2. 使用 `Release checklist` Issue 表单创建发布 Issue（`type/release`、`area/release`）。
3. 从 `main` 创建发布分支：

   ```powershell
   git switch -c release/v0.1.0
   ```

4. 在 `CHANGELOG.md` 添加 `## [0.1.0] - YYYY-MM-DD` 章节（Keep a Changelog 格式：Added、Changed、Fixed、Security、Known Limitations），并同步中英文用户文档。
5. 一步更新版本并校验变更日志标题：

   ```powershell
   npm run release:prepare -- 0.1.0
   ```

   该命令更新 `package.json` 与 `package-lock.json`；若 `CHANGELOG.md` 缺少 `## [0.1.0]` 章节会拒绝执行。

6. 本地运行：

   ```powershell
   npm run ci
   Invoke-Pester -Path tests\pester -Output Detailed -CI
   ```

7. 在发布分支提交 `chore(release): v0.1.0`，并创建标题为 `chore(release): v0.1.0` 的 PR。CI 会构建候选产物并上传（`zotwisp-dist-<sha>`）；发布 PR 是评审与 E2E 边界。
8. 从该 PR 的 CI 下载候选产物，记录 SHA-256，在真实 WPS 文字 + Zotero 上用合成文档/数据执行 `tests/e2e/CHECKLIST.md`，在 PR 附脱敏摘要；任何运行时/功能区/安装器改动都必须有自己的 E2E 证据。
9. 合并发布 PR（squash）。随后在 `main` 上创建并推送附注标签：

   ```powershell
   git switch main
   git pull --ff-only
   git tag -a v0.1.0 -m "ZotWisp v0.1.0"
   git push origin v0.1.0
   ```

10. `.github/workflows/release.yml` 在 `v*` 标签推送时运行：
    - 校验 `v<tag>` 等于 `package.json` 版本；
    - 重新执行完整 `npm run ci` 门禁；
    - 重新生成 `dist/release/` 资产（确定性 `ZotWisp.dotm`、发布 zip、CycloneDX SBOM、`SHA256SUMS.txt`）；
    - 使用 `actions/attest-build-provenance` 为 `ZotWisp.dotm` 与 zip 生成构建来源证明；
    - 按 `.github/release.yml` 分类自动生成 Release Notes，创建 GitHub Release 并上传资产（重跑时使用 `--clobber`）。
11. 校验已发布版本：下载资产，用 `Get-FileHash` 对照 `SHA256SUMS.txt`，并比较 `ZotWisp.dotm` 哈希与发布 PR 候选产物是否一致；可选执行：

    ```powershell
    gh attestation verify ZotWisp.dotm --repo <owner>/<repo>
    ```

12. 关闭发布 Issue 与里程碑，发布公告。

## 发布资产

| 资产                         | 内容 / 用途                                                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ZotWisp.dotm`               | 可安装模板（12 部件 OOXML 包）。                                                                                                               |
| `ZotWisp-<version>.zip`      | 包含 `ZotWisp.dotm`、`install.ps1`、`uninstall.ps1`、`README.md`、`README.zh-CN.md`、`LICENSE` 与内部 `SHA256SUMS.txt`。相同输入下确定性生成。 |
| `ZotWisp-<version>.cdx.json` | 由 `npm sbom --sbom-format=cyclonedx` 生成的 CycloneDX 1.5 SBOM；含时间戳与 UUID，每次发布重新生成。                                           |
| `SHA256SUMS.txt`             | 以上三个资产的外部校验和。                                                                                                                     |

发布 zip 中的 `install.ps1` 会自动查找同目录的 `SHA256SUMS.txt` 并在复制前校验 `ZotWisp.dotm`。

## 可复现性

- 相同提交、Node/zlib 工具链与包版本下，`ZotWisp.dotm` 逐字节可复现；产物测试连续构建两次并比较字节。
- 相同打包文件下 `ZotWisp-<version>.zip` 确定性生成（固定 DOS 时间戳、排序条目、固定压缩级别）。
- SBOM 因包含创建时间与文档序列号，天然不确定。
- 发布前请确认发布资产哈希与发布 PR 中测试过的候选产物一致。

## 发布工作流失败时

- 在新分支/PR 修复问题；不要重写已发布的标签。若标签从未公布，可删除未完成的草稿/Release 与标签后用递增版本（例如 `v0.1.1`）重新打标；只有从未公开时才可重建同一标签。
- 已发布版本存在严重问题时，发布补丁版本并在旧 Release Notes 中注明；切勿静默移动标签（标签保护规则禁止更新/删除）。

## 仅本地阶段

尚未创建 GitHub 远程仓库时，按相同步骤本地执行：`npm run ci`、Pester、E2E 清单、构建/打包、附注标签 `vX.Y.Z`（不推送），并归档 `dist/release/` 校验和。之后推送该标签即可触发同一发布工作流，无需改动。
