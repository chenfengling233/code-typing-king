# 代码打字王 · Android 原生版

**不再使用 WebView / 浏览器框架。** 全部为 Android 原生 View + Java + 原生 TCP。

## 启动

安装 `代码打字王.apk`。

APK 打开后直接进入单机主页，**不会强制联机**，也不会强制填写服务器地址。

- **单机竞速**：无需服务器，立即开始
- **联机大厅**：玩家主动点击后才进入的独立互动模块
- **玩法说明**

右上角 `⚙`、`联`、`♪`、`?` 悬浮按钮均可拖动，位置会保存，避免刘海/圆角屏重叠。

## 手机打字槽

竞速页面底部有独立的 **「打字槽（手机输入）」**：

- 原生 `EditText`，不是网页隐藏输入框
- 支持 Android 系统输入法输入字符/符号
- 关闭自动纠错/联想
- 单行、自动横向滚动
- 输入内容实时高亮、WPM、准确率
- 解决此前 WebView 不支持手机字符输入的 BUG

## 单机模式（全部原生）

主页提供：

- 无尽竞速
- 限时竞速
- 竞速人机
- AI 陪练
- Hacknet 攻防
- 1v8 混战

设置中可选择：

- 语言：混合 / JavaScript / Python / Rust / C++ / SQL / Bash / CSS / HTML
- 难度：简单 / 中等 / 困难
- 提示：智能 / 即时

单机 Hacknet 支持：

```text
scan → connect → probe → analyze ×6 → solve
ftpcrack / httpcrack / smbcrack / rediscrack
porthack → cat /home/notes.txt → decypher /home/secret.dec ghost
download / rm / dc
```

1v8 混战支持 1–8 AI、阵营选项、AI 删除文件、2.5 秒恢复锁定、IP 报警。

## 手机输入法 TAB 补全

Hacknet 攻防和 1v8 混战的终端输入框下方有独立的 **「TAB 补全」** 按钮：

- 输入 `scan`、`conn`、`analy` 等命令前缀，点击补全命令
- 破解端口必须输入端口号，例如 `ftpcrack 21`、`httpcrack 80`
- 端口号或工具不匹配会被拒绝，避免不输端口直接破解
- 输入 `connect 10` 点击补全目标 IP
- 输入 `download /ho`、`decypher /ho` 点击补全路径
- 不依赖手机输入法是否带 Tab 键
- 点击后自动回到输入框并保持键盘

### 手指拖动上下文与历史

Hacknet 攻防 / 混战的终端日志、竞速代码上下文都支持单指拖动滚动，拖动日志时不会被外层页面抢走。

终端新增：

- **↑ 上一条**
- **↓ 下一条**

等同于电脑终端的上下箭头，可回看并重新执行历史命令。

## 联机互动模块

只有点击「联机大厅」才会连接。支持：

- 主机 IP / 玩家代号
- 房间列表
- 创建房间：无尽 / 限时 / 竞速人机
- 语言选择
- AI 陪练
- 网络环境：**WiFi 局域网 / 流量（仅单人或 AI）**
- 加入房间 / 房主开始
- 原生 TCP 联机竞速
- 联机打字槽

> 不会检测实际网络类型。选择「流量」时创建的房间最多 1 名真人，因此流量环境无法创建 2 人及以上真人局；选择 WiFi 时最多 8 人。创建房间前会提示建议 WiFi。
> 也可以单人创建房间并立即开始。

连接目标：桌面 DX 版 `lobby_server.py` 的 **3211** 端口。单机不需要任何服务器。

## 字体与图标

- 系统粗体，中文优先系统 CJK 字体
- APK 独立键帽图标：`>_` + 网络节点 + `</>`
- 与电脑端图标同族

## 构建

- package：`com.coderush.dx`
- version：1.6（versionCode 7）
- minSdk 23 / targetSdk 34
- Android build-tools + ecj + d8 + aapt2
- 无 AndroidX、无 WebView、无浏览器资产

> 当前环境无 Android 真机/模拟器，APK 已完成编译、资源、DEX、签名验证，未做真机安装回归。
