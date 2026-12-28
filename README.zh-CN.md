# ZotWisp

[English](README.md)

**一个极简、离线、开源的 Windows 集成工具：通过单个 JSA 宏模板，把 Zotero 引文功能带入 WPS 文字。**

ZotWisp 在 WPS 文字功能区添加一个带 7 个按钮的 **Zotero** 选项卡。每个按钮只负责用 Zotero 官方 `WinWord` 集成命令启动本机 `zotero.exe`。所有引文检索、CSL 渲染、书目格式化和文档域编辑都由 Zotero 通过其官方 COM 集成库完成。ZotWisp 不使用 VBA、WPS `jsaddons`、HTTP、Python，运行时也不需要 Node。

> ZotWisp 是独立的社区项目，与 Zotero 或金山官方无关，也未获其背书。Zotero 与 WPS 为其各自权利人的商标。

## 特性

- 单一交付物：`ZotWisp.dotm`（纯文本 OOXML 包，包含可读的 JSA 宏和静态 CustomUI 功能区）。
- 与官方 Zotero Word 插件对应的 7 个按钮：**Add/Edit Citation**、**Add/Edit Bibliography**、**Add Note**、**Add Annotation**、**Document Preferences**、**Refresh**、**Unlink Citations**。
- v0.1 使用纯文字按钮，不使用 WPS 无法渲染的 `imageMso`。
- 无网络访问、无遥测、无自动更新、无在线登录，不包含任何非引用功能。
- 运行时提示为中英双语；按钮标签为英文，与官方一致。
- `.dotm` 由仓库源码确定性构建、可复现（不依赖二进制基座模板）。
- 无需管理员权限、无需 VBA，也不修改 Zotero 配置。

## 环境要求

| 项目           | 要求                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 操作系统       | Windows 10 或 11（x64）。维护者尚未在 Windows 10 上测试。                                                                                |
| WPS Office     | WPS 文字 12.1 或更高版本，需要 JSA 宏环境。已在 WPS Office 12.1.0.30321（32 位、中文个人版、无 VBA 运行库）验证；64 位与英文版尚未测试。 |
| Zotero         | 本机安装 Zotero 桌面版 9.x 或 11.x。已在 Zotero 9.0.3 与 11.0（64 位）验证，其 WinWord 集成协议未变化。                                  |
| Microsoft Word | 不需要。                                                                                                                                 |
| Node.js        | 仅贡献者、构建和测试需要 Node.js 24 LTS；使用已安装的模板不需要 Node。                                                                   |

点击 ZotWisp 按钮前，请**先启动并保持 Zotero 运行**。插件只负责带集成参数启动 `zotero.exe`，对话框与文档编辑均由 Zotero 完成。

## 安装

### 方式 A：发布压缩包（推荐）

1. 从 GitHub Releases 页面下载 `ZotWisp-<version>.zip` 与 `SHA256SUMS.txt`。
2. 解压前在 PowerShell 中校验哈希：

   ```powershell
   Get-FileHash .\ZotWisp-<version>.zip -Algorithm SHA256
   Get-Content .\SHA256SUMS.txt
   ```

3. 关闭所有 WPS 文字窗口和 Zotero。
4. 将压缩包解压到临时目录，使用 PowerShell 7 或 Windows PowerShell 5.1 运行安装脚本：

   ```powershell
   pwsh -File .\install.ps1
   ```

   安装脚本会用同目录下的 `SHA256SUMS.txt` 校验 `ZotWisp.dotm`，检查冲突模板/加载项，并把模板复制到：

   ```text
   %APPDATA%\kingsoft\wps\startup\ZotWisp.dotm
   ```

   可选参数：

   | 参数                     | 说明                                                                                              |
   | ------------------------ | ------------------------------------------------------------------------------------------------- |
   | `-ArtifactPath <path>`   | 指定 `ZotWisp.dotm`（默认使用脚本同目录或源码仓库中的 `dist\ZotWisp.dotm`）。                     |
   | `-MoveWordTemplate`      | 将冲突的 Microsoft Word `Zotero.dotm` 备份到 `%APPDATA%\ZotWisp\Backup`，并从 Word 启动目录移除。 |
   | `-IgnoreConflicts`       | 检测到冲突时继续安装，不移动或删除任何文件。                                                      |
   | `-ExpectedSha256 <hash>` | 使用显式 SHA-256 校验，而非读取 `SHA256SUMS.txt`。                                                |
   | `-WhatIf`                | 仅显示将要执行的操作，不修改文件。                                                                |

5. 启动 WPS 文字。功能区应出现带 7 个按钮的 **Zotero** 选项卡。WPS 默认宏设置下不会弹出“启用宏”提示。

### 方式 B：从源码构建并安装

```powershell
git clone https://github.com/doladola/ZotWisp.git
cd ZotWisp
npm ci
npm run ci
.\scripts\install.ps1
```

`npm run ci` 依次执行格式化检查、Lint、类型检查、隐私审计、带覆盖率的单元/契约/产物测试、构建 `dist\ZotWisp.dotm`、产物校验与发布资产打包。PowerShell 安装器测试需另外使用 Pester 运行。

### 方式 C：手动复制

关闭 WPS 后，将 `dist\ZotWisp.dotm`（或发布包中的 `ZotWisp.dotm`）复制到：

```text
%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm
```

`%APPDATA%\kingsoft\wps\startup` 是自动执行信任位置，请只放入来自可信来源且通过哈希校验的模板。

## 与旧模板/加载项共存

WPS 会加载 `%APPDATA%\kingsoft\wps\startup` 以及 Microsoft Word 启动目录中的模板。以下两种旧集成会与 ZotWisp 冲突：

1. **Microsoft Word VBA 版 `Zotero.dotm`**：位于 `%APPDATA%\Microsoft\Word\Startup\Zotero.dotm`。
   - WPS 会加载它并可能提示启用宏，但无 VBA 的 WPS 个人版无法运行，还会出现第二个 Zotero 选项卡或干扰 ZotWisp。
   - 可运行 `install.ps1 -MoveWordTemplate` 将其备份到 `%APPDATA%\ZotWisp\Backup`，或手动移走/重命名。
   - 如需防止 Zotero 重新安装 Word 模板：退出 Zotero，备份 Zotero Profile 中的 `prefs.js`，在文件末尾添加
     `user_pref("extensions.zoteroWinWordIntegration.skipInstallation", true);`
     后重启 Zotero。若你同时使用 Microsoft Word 并需要官方 Word 插件，请保留 Word 启动目录中的 `Zotero.dotm`，并在 WPS 中接受共存警告。
2. **旧版 Zotero `jsaddons` 加载项**：位于 `%APPDATA%\kingsoft\wps\jsaddons`（例如 `Zotero-Jsa` 目录或 `publish.xml` 中提到 Zotero 的条目）。
   - 请先手动卸载旧加载项并从 `publish.xml` 删除对应条目。
   - ZotWisp 不会修改或删除 `jsaddons`；安装器检测到冲突会中止（除非显式指定 `-IgnoreConflicts`）。

## 使用

在 WPS 文字中打开文档，点击 **Zotero** 选项卡：

| 按钮                      | 行为（由 Zotero 官方 WinWord 集成代理完成）                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Add/Edit Citation**     | 打开 Zotero 引注对话框（新文档首次会先弹出文档首选项与引文样式选择）。接受后写入真正的 `ADDIN ZOTERO_ITEM CSL_CITATION` 域。                    |
| **Add/Edit Bibliography** | 插入或编辑 `ADDIN ZOTERO_BIBL CSL_BIBLIOGRAPHY` 域。请将光标放在远离已有 Zotero 域的位置；否则 Zotero 可能会询问 “Replace this Zotero field?”。 |
| **Add Note**              | 插入 Zotero 笔记引用。需要库中存在笔记；缺少对应数据时未实测。                                                                                  |
| **Add Annotation**        | 插入 Zotero 批注引用。需要库中存在批注；缺少对应数据时未实测。                                                                                  |
| **Document Preferences**  | 打开 Zotero 文档首选项（引文样式与语言）。切换样式后正文引文与参考文献立即更新。                                                                |
| **Refresh**               | 刷新所有 Zotero 域。文档中没有任何引文时，Zotero 会提示需要先插入引注，这是官方正常行为。                                                       |
| **Unlink Citations**      | 移除 Zotero 域并保留格式化文本。请先备份文档；如首次点击因时序问题未生效，可重试一次。                                                          |

宏只读取活动文档的 `Path` 与 `Name`，从不自行修改文档内容；所有文档编辑均由 Zotero 通过 COM 完成。Zotero 对话框与引文样式属于 Zotero 本身，不属于 ZotWisp。

### Zotero 安装在非默认目录

ZotWisp 默认通过 WPS 内置 `FileSystem` API 检查 `C:\Program Files\Zotero\zotero.exe` 与 `C:\Program Files (x86)\Zotero\zotero.exe`。默认安装不会加载任何本机动态库，也不会触发额外安全确认。

如果两个默认路径都不存在，ZotWisp 会回退到环境变量以及 Windows App Paths / Zotero 注册表项。该回退路径使用 WPS JSA 的 `ffi` 桥接，因此 **WPS 可能会询问一次是否允许加载 Windows 系统库（`kernel32.dll` / `advapi32.dll`）**。点击“允许”或“允许一次”即可定位 Zotero。回退路径同样支持环境变量 `ZOTWISP_ZOTERO_PATH` 指向 `zotero.exe`。整个过程不下载任何内容，也不发起网络请求。

## 卸载

1. 关闭所有 WPS 文字窗口。
2. 在解压后的发布包或源码仓库中运行：

   ```powershell
   pwsh -File .\uninstall.ps1
   ```

   脚本会删除 `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` 以及该目录下残留的 `~$*.dotm` 锁文件，不影响其他模板、`jsaddons` 或 Zotero 配置。

3. 重启 WPS 文字。
4. 可选：如在安装时移动过 Word 版 `Zotero.dotm`，可从 `%APPDATA%\ZotWisp\Backup` 恢复。

## 故障排查

详细说明见 [docs/zh-CN/troubleshooting.md](docs/zh-CN/troubleshooting.md)。常见检查：

- **看不到 Zotero 选项卡**：彻底关闭所有 WPS 窗口后重启；确认 `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` 存在，且没有其他 Zotero 模板。
- **WPS 崩溃保护禁用了模板**：WPS 在模板加载期间被强制结束或崩溃后，可能将其写入 `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls`。关闭 WPS 后先导出备份该注册表键，再删除名称指向 `...\startup\ZotWisp.dotm` 的值，然后重启 WPS。
- **弹出“WPS 宏编辑器”语法错误**：WPS JSA 启动模板只允许顶层函数声明。如修改过宏源码，请确认没有函数外语句并重新运行 `npm run build`。
- **提示找不到 Zotero 或 Shell 失败**：先启动 Zotero，确认已安装 `zotero.exe`，并参考上文的非默认目录说明。
- **弹出 “Replace this Zotero field?” 或“执行此操作前需要插入引注”**：均为 Zotero 官方提示；请移动光标到安全位置或先插入引文。

## 安全与隐私

- 无网络请求、无遥测、无自动更新、无在线账号、无第三方运行时依赖。
- 唯一外部动作是携带 7 个固定命令之一及活动文档路径/名称启动本机 `zotero.exe`。
- 生成的宏不压缩、可直接阅读；构建时会进行 ES5 解析与安全策略检查，禁止 `eval`、`new Function`、网络 API、`cmd.exe` 与 PowerShell。
- 发布资产附带 `SHA256SUMS.txt`、CycloneDX SBOM 与 GitHub 构建来源证明。产物未做 Authenticode 代码签名，请务必校验哈希。
- 完整安全模型与漏洞报告方式见 [SECURITY.zh-CN.md](SECURITY.zh-CN.md)。

## 已验证环境与已知限制

- 已在 WPS Office 12.1.0.30321（32 位中文个人版、无 VBA）与 64 位 Windows 11 上的 Zotero 11.0 验证：从发布 zip 安装并通过 SHA-256 校验、启动时无“启用宏”提示地加载模板、显示带 7 个按钮的 **Zotero** 选项卡，以及在路径包含空格、中文与括号的文档中点击 **Add/Edit Citation** 后成功打开 Zotero 官方“Zotero - 文档首选项”对话框。
- 对话框与文档域编辑（引文、书目、样式切换、刷新、解除链接）由 Zotero 官方 WinWord 代理完成。请在每次发布时使用合成文献库数据按 [tests/e2e/CHECKLIST.md](tests/e2e/CHECKLIST.md) 验证这些依赖文献库数据的流程；v0.1.0 的环境验证记录见 [tests/e2e/RESULTS-v0.1.0.md](tests/e2e/RESULTS-v0.1.0.md)。
- **v0.1.0 环境验证未覆盖**：依赖文献库数据的完整引文/书目插入、`Add Note` / `Add Annotation`（需笔记/批注数据）、尾注引用、复杂修订历史、WPS 64 位、英文版 WPS、Windows 10、超大文档，以及所有语言环境下的非默认 Zotero 路径 `ffi` 回退。
- 未保存文档只传文档名（对齐 Zotero 官方 VBA 行为），其行为取决于 Zotero，尚未完整验证。
- v0.1 功能区仅有文字。待确认 WPS 能稳定渲染本地 PNG 后再考虑原创图标。
- 测试中 `Unlink Citations` 偶尔需要第二次点击才生效，属于时序问题；如首次无变化可重试一次。
- **不需要**开启 Zotero 的 `extensions.zotero.httpServer.localAPI.enabled`。
- 与 Microsoft Word 共存时 WPS 会加载 Word 启动目录的 VBA `Zotero.dotm` 并产生冲突/提示，详见共存章节。

完整的手工验收矩阵见 [tests/e2e/CHECKLIST.md](tests/e2e/CHECKLIST.md)。

## 开发

- [CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md) — 贡献规则与本地流程
- [docs/zh-CN/architecture.md](docs/zh-CN/architecture.md) — 运行时、构建与信任架构
- [docs/zh-CN/development.md](docs/zh-CN/development.md) — 工具链、命令与编码规范
- [docs/zh-CN/testing.md](docs/zh-CN/testing.md) — 测试分层、覆盖率门槛与 E2E 流程
- [docs/zh-CN/release.md](docs/zh-CN/release.md) — 发布流程与校验
- [docs/zh-CN/github-settings.md](docs/zh-CN/github-settings.md) — 仓库规则集、安全设置与 Actions 配置
- [ROADMAP.zh-CN.md](ROADMAP.zh-CN.md) — 工作包与非目标

```powershell
npm ci
npm run ci
# PowerShell 安装器测试（需要 Pester 5.5+ 与 PSScriptAnalyzer）：
Invoke-Pester -Path tests\pester -Output Detailed -CI
```

## 许可证

GPL-3.0-or-later，详见 [LICENSE](LICENSE)。
