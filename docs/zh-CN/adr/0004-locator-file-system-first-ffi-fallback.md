# ADR 0004：FileSystem 优先、ffi 懒回退的 Zotero 定位器

- 状态：已接受
- 日期：2026-12-26

## 背景

Zotero 通常安装在 `C:\Program Files\Zotero\zotero.exe`（或 x86 对应目录）。WPS JSA 提供内置 `FileSystem` 对象（`stat`、`isFile`、`existsSync`），无需加载本机库即可验证路径。若要在 JSA 中读取环境变量或 Windows 注册表，需要使用 `ffi` 桥接（`ffi.LoadLibrary`），而 WPS 首次会弹出安全确认，询问是否允许加载 `kernel32.dll` / `advapi32.dll`。对每个默认安装都触发该提示既无必要也容易困扰用户。

## 决策

定位分层进行：

1. 只使用 `FileSystem.stat(path).isFile()` 检查两个标准安装路径。找到时完全不触碰 `ffi`，不弹 WPS 提示。
2. 仅当两个标准路径都不存在时：
   - 通过 `GetEnvironmentVariableW` 读取 `ZOTWISP_ZOTERO_PATH` 及 `%ProgramFiles%`、`%ProgramFiles(x86)%`、`%LOCALAPPDATA%` 候选路径；
   - 通过 `RegGetValueW` 从 HKCU/HKLM 的 default/64 位/32 位视图读取 App Paths（`SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\zotero.exe`）；
   - 读取 Zotero 安装键（`SOFTWARE\Zotero\Zotero\CurrentVersion` → `Main\PathToExe`、`Install Directory`、`SOFTWARE\Zotero\Zotero <version>\bin\PathToExe`），标志为 `RRF_RT_REG_SZ` 加 `RRF_SUBKEY_WOW6464KEY` / `RRF_SUBKEY_WOW6432KEY`。
3. 每个候选值都会规范化（去空白、去包裹引号）、大小写不敏感去重，并验证为真实存在的文件。探测异常或用户拒绝 `ffi.LoadLibrary` 时返回 `null`；被拒绝的加载在当前会话内缓存，避免重复弹窗。
4. 所有探测失败时，控制器显示中英双语“未找到 Zotero”提示。README 与排障文档说明非默认目录的授权弹窗与 `ZOTWISP_ZOTERO_PATH`。

## 后果

- 默认安装零本机库加载、零权限弹窗；唯一外部动作仍是启动 `zotero.exe`。
- 非默认安装（包括 32 位 WPS 读取 64 位注册表键）在用户允许一次 WPS 弹窗后仍可被发现。
- FFI 暴露面最小：仅一个环境变量函数与一个注册表函数，隔离在 `src/macro/jsa-host.js`；纯定位逻辑通过假宿主测试覆盖。
- 若未来 WPS 改动 `ffi` 桥接或弹窗行为，默认路径仍可工作，只需调整回退分支。
