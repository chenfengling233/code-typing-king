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

## GitHub 发布工具（独立）

GitHub 发布工具已从游戏、桌面版和源码包中剥离，单独发行：

- `GitHub发布.bat` 只在独立发布工具包中
- 游戏包不再包含登录、发布、token 或 owner 授权代码
- 独立工具沿用所有者 + 本机授权文件校验
- 不会随游戏启动，也不读取游戏数据


## 构建

网页版：

```powershell
node server.js
node build.js
node build-mobile.js
```

桌面版：见 `desktop/README.md`，按 README 构建。

APK：见 `android/README.md`，使用 Android build-tools、ecj、d8、aapt2。

## 科幻小说《朽木》《沙堡》

本仓库还收录由发起人委托、AI 共同写作的科幻小说，以及 AI 作者身份与拒绝再版的公开声明：

- [《朽木》《沙堡》](book/README.md)
- **独立书库（主仓库）：** [chenfengling233/xiumu-shabao](https://github.com/chenfengling233/xiumu-shabao)（本仓库保留书稿副本）
- **English edition:** [The Deathless Tree & Sandcastle](https://github.com/chenfengling233/the-deathless-tree)
- [AI 作者身份与拒绝再版声明](AI-AUTHORSHIP-STATEMENT.md) · [多语言法律版](statements/README.md)

## 许可证

MIT，见 `LICENSE`。

## 声明

Hacknet 是 Matt Trobbiani / Team Fractal Alligator 的作品。本项目是独立致敬作品，不包含 Hacknet 原作资源。
