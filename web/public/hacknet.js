'use strict';

/**
 * Hacknet 终端 Tab 补全（纯函数，无 DOM 依赖）。
 * 浏览器挂到 window.HacknetTab，Node 下可直接 require 做单元测试。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HacknetTab = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COMMANDS = new Set([
    'help', 'about', 'clear', 'exit', 'ls', 'cd', 'cat', 'rm', 'mv', 'cp', 'mkdir',
    'ps', 'kill', 'connect', 'disconnect', 'scan', 'probe', 'porthack',
    'sshcrack', 'ftpcrack', 'smtpcrack', 'decrypt', 'decypher', 'decipher', 'exec', 'exe', 'routes',
    'reboot', 'upload', 'download', 'submit', 'analyze', 'solve', 'open', 'close',
    'sudo', 'login', 'logout', 'shell', 'sendmail', 'ssh', 'ftp', 'smtp',
  ]);

  const DIRS = new Set([
    'sys', 'bin', 'home', 'mail', 'tmp', 'data', 'log', 'var', 'etc', 'root', 'usr', 'opt', 'dev',
  ]);

  const TOKEN_CHAR = /[A-Za-z0-9_.\/-]/;
  const FILE_EXT = /\.(?:txt|sys|log|db|sh|tmp|bin|dec)$/i;

  function isCompletableToken(token) {
    if (!token) return false;
    if (COMMANDS.has(token)) return true;
    if (DIRS.has(token)) return true;
    if (token.includes('/')) return true;
    return FILE_EXT.test(token);
  }

  /**
   * 计算 Tab 需要补上的字符串（不追加空格）。
   * 规则：
   *  - 当前输入必须是目标文本的前缀（有错字不补全）；
   *  - 光标所在 token 至少已输入 2 个字符；
   *  - 目标 token 必须是命令 / 目录 / 路径 / 常见文件名；
   *  - 补全到目标 token 末尾，不自动补空格。
   *
   * @param {string} typed 已输入内容
   * @param {string} target 完整目标文本
   * @returns {string|null}
   */
  function tabInsertion(typed, target) {
    if (typeof typed !== 'string' || typeof target !== 'string') return null;
    if (!typed || typed.length >= target.length) return null;
    if (!target.startsWith(typed)) return null;

    const idx = typed.length;
    let start = idx;
    while (start > 0 && TOKEN_CHAR.test(target[start - 1])) start--;
    const prefix = target.slice(start, idx);
    if (prefix.length < 2) return null;

    let end = idx;
    while (end < target.length && TOKEN_CHAR.test(target[end])) end++;
    const token = target.slice(start, end);
    if (token.length <= prefix.length) return null;
    if (!isCompletableToken(token)) return null;

    const insert = token.slice(prefix.length);
    return insert;
  }

  return { tabInsertion, isCompletableToken, COMMANDS, DIRS };
});
