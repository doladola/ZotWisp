# ADR 0003：确定性的 `.dotm` 构建与发布管线

- 状态：已接受
- 日期：2026-12-26

## 背景

会自动从 WPS 启动目录加载的插件需要可复现、可审计的构建。提交一个不透明的第三方 `.dotm` 基座或手工拼装 ZIP 会让改动难以评审，并可能隐藏二进制载荷。发布资产还需要完整性元数据，但不能依赖代码签名证书。

## 决策

- OOXML 模板部件以可读文本存放在 `src/template/` 下，不提交二进制基座模板。
- `src/ribbon/ribbon.config.mjs` 驱动 CustomUI 生成，并按 `src/shared/protocol.js` 校验（精确的 7 个按钮、ID、顺序与回调）。
- `word/JDEData.bin` 由打包后的宏源码经 XML 转义生成，并包含已验证的 WPS 工程元数据（`<name>Project</name>`、`main` 模块、`property` 元素）。
- 项目内的小型 ZIP 写入器（`scripts/lib/zip.mjs`）固定 DOS 时间戳为 1980-01-01，使用 UTF-8 条目名、无 extra 字段、排序后的确定性条目顺序与固定 deflate 设置，并用独立读取库（`fflate`）验证。
- `scripts/lib/verify-dotm.mjs` 独立检查：
  - ZIP 本地文件头签名与条目白名单（仅 12 个部件，禁止 `vbaProject.bin` 与路径穿越）；
  - 严格 XML 良构、Content-Types 与 Override 完整性、关系目标（禁止外部/不完整/越界/重复关系）；
  - 必需的包/文档关系，包括 `jdeExtension`；
  - CustomUI 命名空间、唯一选项卡、按协议顺序排列的 7 个按钮、回调名与禁用的动态/图片属性；
  - JDEData 工程结构、codetext 往返、ES5 解析、顶层函数限制、安全策略与版本横幅。
- `scripts/build.mjs` 写入 `dist/ZotWisp.dotm` 前先自检。
- `scripts/package-release.mjs` 生成：
  - `ZotWisp.dotm`（确定性）；
  - `ZotWisp-<version>.zip`，包含模板、安装/卸载脚本、双语 README、LICENSE 与内部校验和（相同输入下确定性）；
  - `ZotWisp-<version>.cdx.json`，来自 `npm sbom --sbom-format=cyclonedx`（带新时间戳/UUID）；
  - 外部 `SHA256SUMS.txt`。
- 发布流程：发布 PR 产出候选产物并执行 E2E；合并后推送附注标签 `vX.Y.Z` 触发 `.github/workflows/release.yml`，重新执行所有门禁，用 `actions/attest-build-provenance` 生成来源证明，并自动创建 GitHub Release 与生成的发布说明。

## 后果

- 同一提交、Node/zlib 版本与包版本下，`ZotWisp.dotm` 哈希稳定可复现；产物测试连续构建两次并比较字节。
- 任何新包内部件都必须同步更新模板、Content-Types/关系与校验器白名单。
- 发布产物未做 Authenticode 签名；用户校验 `SHA256SUMS.txt` 与 GitHub 构建来源证明。未来可在不改动构建输入的前提下增加代码签名。
- SBOM 因设计包含时间戳而不可逐字节复现；发布哈希对比针对 `.dotm`/zip，SBOM 哈希仅记录在外部校验和文件中。
