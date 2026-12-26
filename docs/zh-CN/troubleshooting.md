# 故障排查

[English](../troubleshooting.md)

## WPS 中没有出现 Zotero 选项卡

1. 确认已安装文件存在：`%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm`。
2. 彻底关闭**所有** WPS 文字窗口（可在任务管理器中检查有可见窗口的 `wps.exe`），再重新启动 WPS 文字。没有窗口的后台 `wps.exe` 是 WPS 云服务辅助进程，安装器会忽略它们，但模板是在新的文字文档窗口启动时加载的。
3. 确认没有冲突的模板或加载项（见下文）。
4. **WPS 崩溃保护**：若在 `ZotWisp.dotm` 已加载时 WPS 崩溃或被强制结束，WPS 可能把模板路径写入：
   `HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls`。
   关闭 WPS 后先导出备份该注册表键（例如 `reg export "HKCU\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls" backup.reg`），再用注册表编辑器或 `reg delete` 精确删除名称指向 `...\startup\ZotWisp.dotm` 的值，然后重启 WPS。安装器只会警告该条目，绝不会自动修改注册表。
5. WPS 首次启动时可能自动执行修复/更新并在十几秒后重启。刚安装完看不到选项卡时，请等待片刻、完全关闭 WPS 后重开（或重启电脑）。
6. 确认 WPS 为 12.1 或更高版本且具备 JSA 宏环境；过旧版本或精简企业版可能不加载 JSA 启动模板。
7. 如手动修改过生成的宏，宏编辑器可能提示“语法错误：函数外不能使用赋值表达式，变量初始化和函数调用”。WPS 模板顶层只允许函数声明；请运行 `npm run build` 重新生成，不要手改宏。

## 出现“启用宏”提示或第二个 Zotero 选项卡

说明 `%APPDATA%\Microsoft\Word\Startup\Zotero.dotm` 中仍存在 Microsoft Word VBA 版模板。WPS 会加载它并提示启用宏，但无 VBA 的 WPS 个人版无法运行它。请关闭 WPS，备份/移走该文件（可运行 `.\scripts\install.ps1 -MoveWordTemplate`），然后重启 WPS。如需防止 Zotero 重新装回，退出 Zotero，备份 `prefs.js`，添加 `user_pref("extensions.zoteroWinWordIntegration.skipInstallation", true);`，再重启 Zotero。若你使用 Microsoft Word 并需要官方插件，请保留该文件并接受 WPS 也会看到它。

## 安装器提示“存在冲突，已中止安装”

- **Word 模板冲突**：使用 `-MoveWordTemplate` 将 `Zotero.dotm` 备份到 `%APPDATA%\ZotWisp\Backup`，或在关闭 WPS 与 Word 后手动移走。
- **旧版 `jsaddons` 冲突**：检查 `%APPDATA%\kingsoft\wps\jsaddons`，手动卸载旧 Zotero 加载项目录，并从 `publish.xml` 删除对应条目。ZotWisp 不会自动修改 `jsaddons`；`-IgnoreConflicts` 可在不删除任何文件的情况下继续安装，但可能出现重复选项卡或行为混乱。
- **WPS 启动目录存在其他 Zotero `.dotm`**：请移走，只保留 ZotWisp.dotm。

## 安装器因 WPS 正在运行而拒绝执行

关闭所有有可见窗口的 WPS 文字窗口后重试。检查逻辑只针对拥有可见主窗口的 `wps.exe`，后台云服务进程不会阻塞安装。`-SkipProcessCheck` 仅用于测试/高级场景。

## 哈希不匹配

重新下载发布资产。`SHA256SUMS.txt` 必须包含与安装包文件名匹配的行。本地构建时请运行 `npm run build`，并通过 `-ExpectedSha256` 或 `npm run package:release` 生成的 `SHA256SUMS.txt` 校验。

## WPS 询问是否允许加载 kernel32.dll / advapi32.dll

只有非默认安装路径的回退分支会触发：默认路径 `C:\Program Files\Zotero\zotero.exe` 使用 WPS `FileSystem` 检查，不加载本机库。若 Zotero 安装在别处，WPS 会在允许 `ffi` 读取环境变量与注册表前询问。点击“允许一次”或“允许”即可；若点击“禁止”，ZotWisp 会提示找不到 Zotero，重启 WPS 后可重试，或将 Zotero 安装到标准位置。该过程不涉及任何网络请求。允许后也可用环境变量 `ZOTWISP_ZOTERO_PATH` 指向 `zotero.exe` 完整路径。

## 点击按钮提示“未找到 Zotero”或“无法启动 Zotero”

- 先启动 Zotero 并保持运行。
- 确认已安装 `zotero.exe`，并参考上面的非默认目录说明。
- 若第二行包含本机错误详情，多为 `Shell` 调用失败：确认 Zotero 可执行文件未被安全软件拦截或快捷方式损坏。
- 插件不使用 WPS 的 `OAAssist` 或 `cmd.exe`，不要尝试从宏通过命令行中转启动 Zotero。

## Zotero 弹出 “Replace this Zotero field?”

运行 **Add/Edit Bibliography**（或其他插入命令）时光标位于已有 Zotero 域内或紧邻域。请把光标移到远离 Zotero 域的空白段落再点击。这是 Zotero 官方行为。

## Refresh 提示需要先插入引注

文档中还没有任何 Zotero 引文。请先插入引文；这是 Zotero 官方正常提示。

## Unlink Citations 第一次似乎没有生效

测试中偶尔出现第一次解除链接需要重试的时序问题。请稍等一秒后再次点击 **Unlink Citations**。解除链接会把域替换为静态文本，操作前请备份文档。

## 切换引文样式后文本异常

修改样式或编辑文献库元数据后请点击 **Refresh**。样式/语言切换由 Zotero 处理；如遇 CSL 样式输出问题请向 Zotero 项目反馈。确保 Zotero 正在运行且没有被阻塞的对话框。

## Add Note / Add Annotation 没有产生预期结果

这两个命令需要 Zotero 库中存在笔记/批注；v0.1 自动化环境没有这类数据，因此未实测。它们原样委托给 Zotero；如失败，请对比官方 Zotero Word 插件行为。

## 卸载

关闭所有 WPS 文字窗口后运行 `.\scripts\uninstall.ps1`，或手动删除 `%APPDATA%\kingsoft\wps\startup\ZotWisp.dotm` 与该目录下残留的 `~$*.dotm` 锁文件。卸载不会修改其他模板、`jsaddons` 或 Zotero 设置。

## 求助时的隐私

发布日志或截图前，请删除姓名、邮箱、Windows 用户名、真实文档路径、机器名、Zotero Profile 名称与真实文献库条目。请使用 `Example Author (2024)` 等合成示例和 `%APPDATA%`、`C:\Users\<name>` 等占位符。
