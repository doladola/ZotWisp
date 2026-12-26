# ADR 0001：把所有引文处理委托给 Zotero 官方 WinWord 代理

- 状态：已接受
- 日期：2026-12-26

## 背景

WPS Office 在注册表中把自己注册为兼容 Word 的 COM 自动化服务器（`Word.Application` / `KWPS.Application`）。Zotero 自带 `libzoteroWinWordIntegration.dll`，即官方 Word 插件使用的 OLE/COM 代理。代理接受如下命令行：

```text
zotero.exe -silent -ZoteroIntegrationAgent WinWord -ZoteroIntegrationCommand <cmd>
  -ZoteroIntegrationDocument "<path>" -ZoteroIntegrationTemplateVersion 1
```

若在 WPS 内自行实现 CSL 渲染、引注对话框、域格式、刷新与解除链接，将重复大量持续演进的 Zotero 功能，并有破坏文档的风险。无 VBA 运行库的 WPS 个人版无法使用 VBA，`jsaddons` WebView 加载项则需要另一套发布/加载体系且常捆绑网络功能。

## 决策

插件是一个带静态 CustomUI 功能区的单 JSA 宏模板，运行时只负责：

1. 把按钮 ID 映射为 7 个官方命令之一；
2. 读取 `ActiveDocument.Path` 与 `ActiveDocument.Name`；
3. 在本机定位 `zotero.exe`；
4. 构造固定的引用后命令行；
5. 调用 `Shell(commandLine, 1)`。

其余全部由 Zotero 官方代理通过 COM 完成。不包含 VBA、`jsaddons`、HTTP 集成、Python/Node 代理、网络访问、遥测或任何非引用功能。

## 后果

- 只要 Zotero 保持 WinWord 协议（`-ZoteroIntegrationTemplateVersion 1`）不变，Zotero 升级即可继续工作；图标、对话框与 CSL 样式均由 Zotero 负责。
- 点击按钮前必须已安装并运行 Zotero。
- 插件只处理字符串并启动本机可执行文件，攻击面小且可审计。
- Zotero 官方对话框与提示（“Replace this Zotero field?”、“需要先插入引注”）属于正常体验，不是 WPS 缺陷。
- 不修改也不需要 Zotero 的 `httpServer.localAPI.enabled` 设置。
