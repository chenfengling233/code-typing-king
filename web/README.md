# 代码打字王 · 网页版

局域网代码打字竞速 + Hacknet 指令渗透 + 联机大厅。

## 启动

双击 `start.bat`，或：

```powershell
node server.js
```

打开控制台显示的地址：

```text
http://localhost:3000
```

同一 WiFi 下把局域网地址发给朋友即可加入。

## 手机端

网页版根地址会自动加载手机响应式样式；也可以直接访问 `/mobile.html`。

- 手机竞速页面底部有独立 **「手机打字槽」**
- 使用系统输入法 `textarea`，支持字符/符号/中文输入法组合事件
- 不再依赖隐藏输入框接收手机键盘
- 代码区与输入区分开，代码区限制高度，输入槽贴近键盘
- 单文件版同样内置该手机适配；桌面打开不受影响

### 手机 TAB 补全

手机输入法没有 Tab 键时：

- Hacknet 竞速：手机打字槽标题栏显示 **TAB 补全**
- Hacknet 攻防 / 混战：终端执行按钮旁显示 **TAB 补全**
- 按钮不会收起键盘，补全后自动回到输入槽
- 桌面端仍可直接按 Tab
- **↑ 上一条 / ↓ 下一条**：手机终端命令历史，等同电脑上下箭头
- 代码区、终端输出支持手指拖动滚动，并保持惯性滚动
- 破解端口必须带端口号，例如 `ftpcrack 21`、`httpcrack 80`；不带端口或端口不匹配会被服务端拒绝
- 大肥鱼 逐键随机节奏，包含手速波动、停顿、偶发按错/退格重打
- Hacknet AI 也会随机停顿、输错命令并重试

## 多语言

- 网页版首次进入自动检测浏览器语言（中文 / English / 日本語 / 한국어 / Español / Français）
- 右上角 🌐 打开可滑动语言列表，可随时切换
- 选择保存在本机浏览器

## 功能

- 无尽 / 限时 / 竞速人机 / 1v8 混战
- AI 陪练
- 联机大厅、房间列表、房主开始、邀请地址
- Hacknet 扫描、端口破解、防火墙 analyze/solve、DEC 解密
- 智能 / 即时打字提示
- 本地音乐
- 粗体微软雅黑 UI
- 网页图标：终端 + 网络节点

## Hacknet 流程

```text
scan
connect <ip>
probe
analyze ×6
solve <密码>
ftpcrack / sshcrack / ...
porthack
cat /home/notes.txt
decypher /home/secret.dec ghost
download /home/secret.dec
```

## 文件

```text
server.js        Node 零依赖服务器
lib/ws.js        手写 WebSocket
public/          前端页面、样式、字体、图标
start.bat        启动脚本
```

## 字体

全部 UI 使用粗体 `Microsoft YaHei`；代码区使用粗体等宽字体。

## 说明

- 零 npm 依赖，仅需 Node.js 18+
- 默认端口 3000，被占用会自动尝试后续端口
- 网页版、单文件版、桌面版、APK 使用同一游戏内核的不同形态
