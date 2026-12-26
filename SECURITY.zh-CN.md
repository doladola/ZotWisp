# 安全策略

[English](SECURITY.md)

## 支持的版本

| 版本           | 是否支持 |
| -------------- | -------- |
| 0.1.x          | 是       |
| 更早的预发布版 | 否       |

## 报告漏洞

发现安全漏洞时**不要公开提 Issue**。

- 仓库托管到 GitHub 后，请使用 **Security → Report a vulnerability**（GitHub 私密漏洞报告），让报告仅在您与维护者之间可见。
- 仅本地阶段，请通过获取本仓库的同一私有渠道联系维护者。

请在报告中包含受影响的版本或提交、WPS 与 Zotero 版本、使用合成数据的最小复现步骤、影响及可能的缓解建议。请勿附带真实文献库数据、凭据或个人路径。

维护者力争在 5 个工作日内确认收到报告，并在修复可用后协调披露。本项目为志愿项目，不提供赏金。

## 安全模型

ZotWisp 的设计目标是简单、可预测、纯本地：

- **无网络**：运行时不产生 HTTP/DNS/WebSocket 流量，不包含遥测、自动更新或在线登录。唯一外部动作是携带文档中记录的 Zotero 官方 WinWord 集成参数启动本机 `zotero.exe`。
- **不处理文档内容**：宏只读取 `ActiveDocument.Path` 与 `ActiveDocument.Name` 并作为命令行参数传递。所有文档访问均由 Zotero 官方 `libzoteroWinWordIntegration.dll` 通过 COM 完成。
- **不内嵌 VBA**：产物不包含 `vbaProject.bin`。
- **严格构造命令**：只接受 7 个固定命令；可执行文件路径与文档路径按 Windows 引用规则传递；参数标志采用白名单。
- **最小权限安装**：安装只把一个 `.dotm` 复制到用户的 `%APPDATA%\kingsoft\wps\startup`，无需管理员权限，不修改注册表，不自动修改 Zotero 配置。
- **宏代码可读**：宏不压缩、不混淆；`eval`、`new Function`、动态导入与网络 API 均被禁止并由测试校验。

## 已知风险与边界

- WPS 启动目录是自动执行信任位置。能写入 `%APPDATA%\kingsoft\wps\startup` 的本地用户可以影响 WPS 加载的模板。请只安装来自可信来源的模板，校验 SHA-256，并优先使用附带构建来源证明的 Release 资产。
- 插件信任按文档搜索顺序找到的 Zotero 可执行文件。能篡改这些位置的本地攻击者已经控制了该用户账户。
- Zotero 官方集成代理不在本项目威胁模型内；Zotero 自身漏洞请向 Zotero 项目报告。
- WPS、Zotero 与 Windows 属于第三方软件，其漏洞不在本项目范围内。
- 发布产物未使用 Authenticode 代码签名证书签名。请校验哈希与每个 Release 附带的 GitHub 构建来源证明。

## 供应链控制

- 仅使用少量开发依赖并由 `package-lock.json` 锁定版本。
- GitHub Actions 固定到完整提交 SHA，默认权限只读。
- Dependabot、依赖审查、CodeQL、Secret Scanning 与发布构建来源证明。
- 确定性构建：同一提交在相同工具链下重新构建得到相同的 `.dotm` SHA-256。
