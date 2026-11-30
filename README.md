# 代码打字王（Code Typing King）

继承 Hacknet 的终端渗透流程，并加入局域网代码打字竞速与联机大厅。

## 四个发行形态

| 形态 | 目录 | 技术 |
|---|---|---|
| 网页版 | `web/` | Node.js 零依赖 + WebSocket + 原生前端 |
| 单文件版 | `single/代码打字王.html` | 单 HTML，客户端 |
| 桌面版 | `desktop/` | 原生桌面版  |
| Android | `android/` | Java WebView 客户端 |

## Hacknet 流程

```text
scan
connect <ip>
probe
analyze ×6
solve <密码>
ftpcrack 21 / sshcrack 22 / smbcrack 445 / rediscrack 6379 / ...
porthack
cat /home/notes.txt
decypher /home/secret.dec ghost
download /home/secret.dec
```

- `probe` 显示端口和防火墙
- `analyze` 连续 6 次逐位解析密码
- `solve` 关闭防火墙
- 端口全破解 + 防火墙关闭后可 `porthack`
- 破解端口必须输入端口号；不带端口或工具与端口不匹配会被拒绝
- 单人混战固定不组阵营，只调节 AI 数量；联机混战才允许设置/标记阵营，所有 AI 同属一个阵营
- 大肥鱼 逐键随机节奏、停顿、偶发按错/退格重打；Hacknet AI 也会输错命令重试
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

## 多语言 UI

支持 6 种界面语言：简体中文、English、日本語、한국어、Español、Français。

- 网页版：自动检测浏览器语言，右上角 🌐 可打开可滑动列表
- 单文件版：首次打开先选择语言
- Android：首次启动先选择语言，设置中可修改
- 桌面版：首次启动先选择语言，菜单右上角可修改
- 游戏内动态日志保留内容原文，核心界面导航/按钮/模式名称本地化

## GitHub 登录窗口与仓库权限

桌面版文件夹中的 `GitHub发布.bat` 会打开 GitHub OAuth Device Flow 登录窗口：

- 显示设备授权代码并打开 GitHub 授权页
- 不读取浏览器 Cookie，不保存账号密码
- 授权 token 仅保存在本机
- 登录后可更新受保护仓库，或上传到自己的指定仓库

### 受保护仓库

`chenfengling233/code-typing-king` 只允许以下条件同时满足时操作：

1. GitHub 登录账号是仓库所有者；
2. 本机存在 `owner.license` 授权文件；
3. 授权文件的机器 ID 和授权 token 哈希校验通过。

其他用户打开工具时自动进入**辅助上传模式**：

- 只能登录自己的 GitHub 账号
- 只能上传到自己填写、且有权限的目标仓库
- 不能调用受保护仓库
- 强行填写受保护仓库会被拒绝

本机授权文件位于：

```text
%LOCALAPPDATA%\CodeTypingKing\owner.license
```

它不包含在源码或发行包中。GitHub 服务端的仓库权限仍是最终边界：非所有者即使修改客户端，也无法用自己的 token 写入受保护仓库。


## 构建

网页版：

```powershell
node server.js
node build.js
node build-mobile.js
```

桌面版：见 `desktop/README.md`，按 README 构建。

APK：见 `android/README.md`，使用 Android build-tools、ecj、d8、aapt2。

## 许可证

MIT，见 `LICENSE`。

## 声明

Hacknet 是 Matt Trobbiani / Team Fractal Alligator 的作品。本项目是独立致敬作品，不包含 Hacknet 原作资源。
