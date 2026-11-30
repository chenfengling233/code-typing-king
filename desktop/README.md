# 代码打字王 · Desktop DX

> 作者：晨风铃

**代码打字王** 是由 **Python 权威主机 + C++ Direct2D 客户端** 组成的原生 Windows 桌面版，继承 Hacknet 的扫描、防火墙分析、解密与端口渗透流程，并加入联机竞速大厅。

## 启动

双击：

- `代码打字王.exe`
- 或 `启动游戏.bat`

EXE 会自动启动同目录下的 `python\python.exe server.py --port 3210`，并显示 Direct2D 窗口。

## 运行环境

- Windows 10 / 11
- DirectX / Direct2D 运行库（Windows 10 自带）
- 无需安装 Python、Node.js 或 Visual Studio

## 联机大厅

菜单右上角 **联机大厅**：

- 本机：服务器 IP `127.0.0.1`，自动启动 `lobby_server.py`（端口 3211）
- 局域网：一台电脑当主机，其他人填写主机局域网 IP
- 玩家代号支持中文
- 创建房间：下拉菜单选择模式 / 挑战语言 / AI 数量 / 阵营
- 房间列表点击加入
- 房主开始后同步同一份代码
- 联机玩家进度/WPM
- 结算投票重开
- 联机混战可标记自己的阵营；所有 AI 同属一个阵营

> 联机大厅支持竞速、Hacknet 攻防、Hacknet 混战。

## 打字提示

竞速模式进入页右上可选择：

- **智能提示**：无输入 6 秒 / 连续错按 2 次 / 累计错按 3 次
- **即时纠错**：每次按错立即弹出

提示面板：目标键、Shift、左右手/手指、按错键、迷你键盘高亮，关闭后 8 秒内不再弹出。

## Hacknet 攻防 / 混战

使用 Hacknet 本体指令流程：

```text
scan
connect <ip>
probe
analyze      ×6
solve <密码>
ftpcrack / sshcrack / ... 破解端口
porthack
cat /home/notes.txt
decypher /home/secret.dec ghost
download /home/secret.dec
```

- `probe` 显示开放端口和防火墙状态
- `analyze` 连续 6 次逐位解析防火墙密码
- `solve <密码>` 关闭防火墙
- 端口全部破解且防火墙关闭后才能 `porthack`
- 目标文件包含加密的 `/home/secret.dec`
- `cat /home/notes.txt` 可找到 DEC 密码
- `decypher <文件> <密码>` 解密后才能下载
- 再次破解会重置端口与防火墙，需要重新分析

## 其他模式

- 无尽竞速 / 限时竞速 / 竞速人机
- 无尽 + AI 陪练
- 1v8 Hacknet 混战（单人只调 AI 数量，不设阵营）
- AI 删除玩家文件/日志、锁定减半、IP 报警
- 本地音乐（MCI，mp3/wav）

## GitHub 登录 / 开源发布

双击 **`GitHub发布.bat`**：

- 使用 GitHub OAuth Device Flow 登录
- 不读取浏览器 Cookie，不保存账号密码
- 登录 token 仅保存在本机 `%LOCALAPPDATA%\CodeTypingKing`
- 窗口会自动显示授权代码并打开 GitHub 授权页
- **所有者模式**：GitHub 账号为仓库所有者，且本机 `owner.license` 授权文件校验通过时，才能更新 `chenfengling233/code-typing-king`
- **辅助上传模式**：其他用户只能登录并上传到自己填写的目标仓库，不能调用受保护仓库
- 受保护仓库需要双重校验：所有者账号 + 本机授权文件

## 功能模块

- **竞速挑战**：统一入口，内含无尽、限时、竞速人机、AI 陪练；进入后选择代码语言
- **Hacknet 混战**：独立模块，单人只调 AI 数量，不设阵营
- **Hacknet 攻防**：独立模块
- **联机大厅**：竞速、Hacknet 攻防、Hacknet 混战；有独立挑战语言、AI 数、阵营菜单
- 联机混战可标记玩家阵营，所有 AI 同属一个阵营；单人混战固定不组阵营

点击挑战卡片会进入对应模块，不再经过会闪退的旧配置页。

## 多语言

- 首次启动先选择界面语言：简体中文 / English / 日本語 / 한국어 / Español / Français
- 语言保存在程序目录 `lang.txt`
- 主界面右上角 **⚙ 设置 / 语言** 可再次切换
- 核心菜单已多语言；游戏内动态日志保留原文

- 所有 UI 使用**粗体微软雅黑**（`Microsoft YaHei` / `Microsoft YaHei UI`）
- 代码区使用粗体等宽字体
- 图标：终端提示符 `>_` + 网络连线 + 代码括号，表达 Hacknet 继承与联机元素
- EXE 内嵌图标

## 目录

```
代码打字王.exe
server.py             单机/AI 主机
lobby_server.py       联机大厅主机
game/                 竞速 / Hacknet / 混战逻辑
python/               便携 Python 运行时
client-src/           C++ 源码
README.md
```

## 说明

- Python 3210 单机服务、3211 联机大厅；APK/网页版使用 3000 WebSocket，不互通。
- 局域网需放行 Windows 防火墙 3211。
- 本地音乐使用 Windows MCI；无法播放的格式请转为 mp3/wav。
- 网页版、单文件版、APK 版见桌面其他发布目录。
