# 代码打字王（Code Typing King）

> 作者：晨风铃

继承 Hacknet 的终端渗透流程，并加入局域网代码打字竞速与联机大厅。

## 四个发行形态

| 形态 | 目录 | 技术 |
|---|---|---|
| 网页版 | `web/` | Node.js 零依赖 + WebSocket + 原生前端 |
| 单文件版 | `single/代码打字王.html` | 单 HTML，客户端 |
| 桌面 DX | `desktop/` | Python 权威主机 + C++ Direct2D |
| Android | `android/` | Java 原生 View + TCP（无 WebView） |

## Hacknet 流程

```text
scan
connect <ip>
probe
analyze ×6
solve <密码>
ftpcrack / sshcrack / smbcrack / ...
porthack
cat /home/notes.txt
decypher /home/secret.dec ghost
download /home/secret.dec
```

- `probe` 显示端口和防火墙
- `analyze` 连续 6 次逐位解析密码
- `solve` 关闭防火墙
- 端口全破解 + 防火墙关闭后可 `porthack`
- 加密的 `/home/secret.dec` 需要 `decypher` 后下载
- 再次破解会重置端口和防火墙

## 手机输入

网页版、单文件版和 Android 都提供独立手机打字槽：

- Web / 单文件：移动端显示 `<textarea id="mobileTypeInput">`，使用系统输入法
- Android：原生 `EditText` 打字槽，不使用 WebView
- 代码区与输入区分开，避免隐藏输入框吞字符
- 支持字符、符号、组合输入事件
- APK 默认进入单机，联机为独立可选模块

## 字体 / 图标

- UI：粗体微软雅黑
- 代码：粗体等宽
- 图标：终端 `>_` + 网络连线 + `</>`，表达 Hacknet 继承 + 联机
- APK 使用独立键帽图标，与桌面同族

## GitHub 登录窗口

桌面版文件夹中的 `GitHub发布.bat` 会打开 GitHub OAuth Device Flow 登录窗口：

- 显示设备授权代码并打开 GitHub 授权页
- 不读取浏览器 Cookie，不保存账号密码
- 授权 token 仅保存在本机
- 登录后可创建仓库并推送本源码目录

完整推送说明见 `PUSH-GITHUB.md`。

## 构建

网页版：

```powershell
node server.js
node build.js
node build-mobile.js
```

桌面 DX：见 `desktop/README.md`，使用 MinGW-w64 + Direct2D。

APK：见 `android/README.md`，使用 Android build-tools、ecj、d8、aapt2。

## 许可证

MIT，见 `LICENSE`。

## 声明

Hacknet 是 Matt Trobbiani / Team Fractal Alligator 的作品。本项目是独立致敬作品，不包含 Hacknet 原作资源。
