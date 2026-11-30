'use strict';

/**
 * 代码打字王 —— 局域网代码打字竞速
 * 零依赖：HTTP 静态服务 + 自研 WebSocket + 房间/对局逻辑。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { attachWS } = require('./lib/ws');
const content = require('./lib/content');
const generator = require('./lib/generator');

const BASE_PORT = Number(process.env.PORT) || 3000;
const COUNTDOWN_MS = Math.max(600, Number(process.env.COUNTDOWN_MS) || 3200);
const ROUND_MS = Math.max(10000, Number(process.env.ROUND_MS) || 180000);
const NET_TIMER_MS = Math.max(2000, Number(process.env.NET_TIMER_MS) || 35000);
const NET_SCAN_MS = Math.max(1000, Number(process.env.NET_SCAN_MS) || 8000);
const HACK_PORT_DEFS = [
  { service: 'ftp', port: 21, tool: 'ftpcrack', label: 'FTP' },
  { service: 'ssh', port: 22, tool: 'sshcrack', label: 'SSH' },
  { service: 'smtp', port: 25, tool: 'smtpcrack', label: 'SMTP' },
  { service: 'http', port: 80, tool: 'httpcrack', label: 'HTTP' },
  { service: 'https', port: 443, tool: 'tlscrack', label: 'HTTPS' },
  { service: 'smb', port: 445, tool: 'smbcrack', label: 'SMB' },
  { service: 'mysql', port: 3306, tool: 'sqlcrack', label: 'MySQL' },
  { service: 'rdp', port: 3389, tool: 'rdpcrack', label: 'RDP' },
  { service: 'redis', port: 6379, tool: 'rediscrack', label: 'Redis' },
  { service: 'mongo', port: 27017, tool: 'mongocrack', label: 'MongoDB' },
];
const HACK_PORT_BY_SERVICE = new Map(HACK_PORT_DEFS.map((p) => [p.service, p]));
const HACK_PORT_BY_NUMBER = new Map(HACK_PORT_DEFS.map((p) => [p.port, p]));
const HACK_CMD_PORT = new Map(HACK_PORT_DEFS.map((p) => [p.tool, p.service]));
const HACK_WAIT = {
  scan: 2000,
  connect: 800,
  probe: 2200,
  analyze: 1800,
  solve: 1200,
  cat: 500,
  decypher: 3000,
  ftpcrack: 3000,
  sshcrack: 3000,
  smtpcrack: 3000,
  httpcrack: 3000,
  tlscrack: 3000,
  smbcrack: 3000,
  sqlcrack: 3000,
  rdpcrack: 3000,
  rediscrack: 3000,
  mongocrack: 3000,
  porthack: 4000,
  ls: 800,
  download: 2500,
  rm: 2500,
  disconnect: 0,
};
const BOT_HACK_MULT = { easy: 1.35, medium: 1.15, hard: 1.0 };
const BOT_RACE_WPM = { easy: 35, medium: 55, hard: 75 };
const HACK_MEM = {
  scan: 8,
  connect: 5,
  probe: 12,
  analyze: 10,
  solve: 6,
  cat: 3,
  decypher: 12,
  ftpcrack: 18,
  sshcrack: 18,
  smtpcrack: 18,
  httpcrack: 18,
  tlscrack: 18,
  smbcrack: 18,
  sqlcrack: 18,
  rdpcrack: 18,
  rediscrack: 18,
  mongocrack: 18,
  porthack: 12,
  ls: 3,
  download: 8,
  rm: 12,
  disconnect: 0,
};
const MEM_RELEASE_MS = 2500;

function hackSequenceMem(services) {
  let total = HACK_MEM.scan + HACK_MEM.connect + HACK_MEM.probe + HACK_MEM.porthack;
  for (const service of services) {
    const def = HACK_PORT_BY_SERVICE.get(service);
    if (def) total += HACK_MEM[def.tool];
  }
  return total;
}
const HACK_FILES = [
  { path: '/flag.dat', name: 'flag.dat', points: 50, content: 'flag{code_typing_king_porthack}\n' },
  { path: '/accounts.txt', name: 'accounts.txt', points: 25, content: 'admin: hunter2\nroot: toor\n' },
  { path: '/home/readme.txt', name: 'readme.txt', points: 5, content: 'welcome to the node\n' },
  { path: '/home/notes.txt', name: 'notes.txt', points: 10, content: '运维备注：DEC 密码 = ghost\n' },
  { path: '/sys/config.sys', name: 'config.sys', points: 15, content: 'kernel = x-server.sys\n' },
  { path: '/sys/x-server.sys', name: 'x-server.sys', points: 20, content: '# x-server service map\n' },
  { path: '/bin/deploy.sh', name: 'deploy.sh', points: 15, content: '#!/bin/sh\nnpm run build\n' },
  { path: '/bin/cache.tmp', name: 'cache.tmp', points: 5, content: 'cached nodes: 0\n' },
  { path: '/home/secret.dec', name: 'secret.dec', points: 40, encrypted: true, content: '#DEC_ENC:: header=...\n' },
];

function findHackFile(arg) {
  if (!arg) return null;
  return HACK_FILES.find((f) => f.path === arg || f.name === arg) || null;
}
const HACK_HELP = [
  'help                     显示指令',
  'scan                     扫描一个未知节点',
  'connect <ip>             接入目标节点',
  'probe                    探测端口号/服务与防火墙',
  'analyze                  分析防火墙（连续 6 次）',
  'solve <密码>             关闭防火墙（analyze 得出密码）',
  'cat <file>               读取目标文件',
  'decypher <file> <密码>   解密 DEC 文件',
  '破解必须带端口号: ftpcrack 21  sshcrack 22  smtpcrack 25  httpcrack 80',
  'tlscrack 443  smbcrack 445  sqlcrack 3306',
  'rdpcrack 3389  rediscrack 6379  mongocrack 27017',
  'porthack                 所有端口破解且防火墙关闭后取得访问权（+25）',
  'ls                       列出目标文件',
  'download <file> | *     下载目标文件（按文件计分）',
  'rm <file> | rm *         删除目标文件（得分；目标扣分并锁定输入）',
  'disconnect | dc          断开当前目标',
  '内存: scan8 connect5 probe12 crack18 porthack12 ls3 download8 rm12',
  'clear                    清屏',
];
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_PLAYERS = 8;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

let currentPort = BASE_PORT;
let playerSeq = 0;
let roomSeq = 0;

/** @type {Map<string, any>} */
const players = new Map();
/** @type {Map<string, any>} */
const rooms = new Map();

// ---------------------------------------------------------------- utilities

function clampInt(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanName(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
}

function cleanRoomName(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
}

function safeLang(raw) {
  return content.LANGS.some((l) => l.id === raw) ? raw : 'mixed';
}

function safeDiff(raw) {
  return ['easy', 'medium', 'hard'].includes(raw) ? raw : 'easy';
}

function nameOf(id) {
  const p = players.get(id);
  return p ? p.name : '已离开';
}

function currentRoom(p) {
  return p.roomId ? rooms.get(p.roomId) : null;
}

function lanURLs(port) {
  const out = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] || []) {
      if (ni.family === 'IPv4' && !ni.internal) {
        out.push('http://' + ni.address + ':' + port);
      }
    }
  }
  return out;
}

function roomPlayers(room) {
  return room.players.map((id) => players.get(id)).filter(Boolean);
}

function roomHumans(room) {
  return roomPlayers(room).filter((p) => !p.isBot);
}

function setupMeleeBots(room) {
  const desired = Math.max(1, Math.min(8, Number(room.melee && room.melee.botCount) || 4));
  room.melee.botCount = desired;
  const existing = new Map();
  for (const id of room.botIds || []) {
    const pl = players.get(id);
    if (pl && pl.isBot) existing.set(id, pl);
  }
  for (const [id, pl] of existing) {
    if (Number(pl.meleeSlot) > desired) {
      players.delete(id);
      room.players = room.players.filter((pid) => pid !== id);
      existing.delete(id);
    }
  }
  for (let i = 1; i <= desired; i++) {
    const slot = i;
    let bot = [...existing.values()].find((pl) => pl.meleeSlot === slot);
    if (!bot) {
      const id = room.id + '-ai' + slot;
      bot = {
        id,
        name: 'NEURO-' + slot,
        ws: null,
        roomId: room.id,
        isBot: true,
        meleeSlot: slot,
        faction: 'AI',
      };
      players.set(id, bot);
      room.players.push(id);
      assignNet(room, id);
      existing.set(id, bot);
    }
    bot.faction = 'AI';
  }
  room.botIds = [...existing.values()].sort((a, b) => a.meleeSlot - b.meleeSlot).map((pl) => pl.id);
  room.botId = room.botIds[0] || null;
}

function assignMeleeFactions(room) {
  if (!room.melee) return;
  const n = room.melee.factions;
  const humans = roomHumans(room);
  humans.forEach((pl, i) => {
    room.humanFactions.set(pl.id, n > 0 ? (i % n) + 1 : 0);
  });
  for (const id of room.botIds || []) {
    const bot = players.get(id);
    if (bot) bot.faction = 'AI';
  }
}

function factionOf(room, id) {
  const pl = players.get(id);
  if (!pl) return 0;
  if (pl.isBot) return 'AI';
  return room.humanFactions.get(id) || (room.melee && room.melee.factions ? 1 : 0);
}

function canHackTarget(room, attackerId, targetId) {
  if (attackerId === targetId) return false;
  if (!room || room.mode !== 'melee' || !room.melee || !room.melee.factions) return true;
  const attacker = players.get(attackerId);
  const target = players.get(targetId);
  if (!attacker || !target) return false;
  if (attacker.isBot && target.isBot) return false;
  if (!attacker.isBot && !target.isBot && factionOf(room, attackerId) === factionOf(room, targetId)) {
    return false;
  }
  return true;
}

function onMeleeConfig(p, msg) {
  const room = currentRoom(p);
  if (!room || room.mode !== 'melee' || room.status !== 'idle') return;
  if (room.hostId !== p.id) {
    send(p.id, { t: 'error', text: '只有房主可以调整混战设置' });
    return;
  }
  const botCount = Math.max(1, Math.min(8, Number(msg.botCount) || room.melee.botCount));
  const factions = [0, 2, 3].includes(Number(msg.factions)) ? Number(msg.factions) : room.melee.factions;
  room.melee.botCount = botCount;
  room.melee.factions = factions;
  setupMeleeBots(room);
  assignMeleeFactions(room);
  sendRoom(room);
  broadcastLobby();
}

function onSetFaction(p, msg) {
  const room = currentRoom(p);
  if (!room || room.mode !== 'melee' || room.status !== 'idle') return;
  const n = room.melee ? room.melee.factions : 0;
  if (!n) return;
  const faction = Math.max(1, Math.min(n, Number(msg.faction) || 1));
  room.humanFactions.set(p.id, faction);
  sendRoom(room);
}

// ---------------------------------------------------------------- net / ip

function assignNet(room, pid) {
  if (room.net.ips.has(pid)) return room.net.ips.get(pid);
  const host = room.nextHost++;
  const ip = '10.13.' + room.ipByte + '.' + host;
  room.net.ips.set(pid, ip);
  room.net.states.set(pid, {
    targetId: null,
    deadline: 0,
    scanAt: 0,
    known: new Set(),
    logs: [],
    logSeq: 0,
  });
  return ip;
}

function netLog(room, pid, kind, ip, text) {
  const st = room.net.states.get(pid);
  if (!st) return null;
  st.logSeq++;
  const entry = { id: 'n' + st.logSeq, t: Date.now(), kind, ip: ip || '', text: text || '' };
  st.logs.unshift(entry);
  if (st.logs.length > 40) st.logs.length = 40;
  return entry;
}

function netStateOf(room, pid) {
  const st = room.net.states.get(pid);
  if (!st) return null;
  const target = st.targetId ? players.get(st.targetId) : null;
  const targetSt = target ? room.net.states.get(target.id) : null;
  const known = [];
  for (const id of st.known) {
    const pl = players.get(id);
    const ip = room.net.ips.get(id);
    if (pl && ip) known.push({ id, name: pl.name, ip });
  }
  return {
    t: 'netState',
    mode: room.game ? room.game.mode : null,
    ip: room.net.ips.get(pid) || null,
    targetId: target ? target.id : null,
    targetName: target ? target.name : null,
    targetIp: target ? room.net.ips.get(target.id) : null,
    deadline: st.deadline || 0,
    scanAt: st.scanAt || 0,
    known,
    logs: st.logs,
    targetLogs: targetSt ? targetSt.logs : null,
  };
}

function sendNetState(room, pid) {
  const payload = netStateOf(room, pid);
  if (payload) send(pid, payload);
}

function sendNetStateAll(room) {
  for (const pid of room.players) sendNetState(room, pid);
}

function sendNetStateWatchers(room, ownerId) {
  sendNetState(room, ownerId);
  for (const [pid, st] of room.net.states) {
    if (pid !== ownerId && st.targetId === ownerId) sendNetState(room, pid);
  }
}

function stopNetTimer(room) {
  if (room.net.timer) {
    clearInterval(room.net.timer);
    room.net.timer = null;
  }
}

function startNetTimer(room) {
  stopNetTimer(room);
  room.net.timer = setInterval(() => {
    const g = room.game;
    if (!g || g.mode !== 'hack' || g.ended) {
      stopNetTimer(room);
      return;
    }
    const now = Date.now();
    for (const pid of room.players) {
      const st = room.net.states.get(pid);
      if (!st) continue;
      const gs = g.states.get(pid);
      if (!gs) continue;
      if (!st.targetId) {
        st.deadline = now + NET_TIMER_MS;
        continue;
      }
      if (now < st.deadline) continue;

      const target = players.get(st.targetId);
      if (!target) {
        st.targetId = null;
        st.deadline = now + NET_TIMER_MS;
        sendNetState(room, pid);
        continue;
      }
      const targetGameState = g.states.get(target.id);
      if (!targetGameState) {
        st.targetId = null;
        st.deadline = now + NET_TIMER_MS;
        sendNetState(room, pid);
        continue;
      }

      const ownIp = room.net.ips.get(pid);
      const targetIp = room.net.ips.get(target.id);
      st.known.add(target.id);
      const tst = room.net.states.get(target.id);
      if (tst) tst.known.add(pid);

      netLog(room, target.id, 'expose', ownIp, '反制程序捕获攻击者');
      netLog(room, pid, 'trace', targetIp, '反制程序回传目标 IP');

      st.deadline = now + NET_TIMER_MS;
      sendNetState(room, pid);
      sendNetStateWatchers(room, target.id);
      send(target.id, {
        t: 'notice',
        text: '反制程序捕获攻击者 IP：' + ownIp,
        level: 'error',
      });
      send(pid, {
        t: 'notice',
        text: '反制倒计时归零：对方已获知你的 IP，目标 IP 已记入日志',
        level: 'error',
      });
    }
  }, 500);
}

function resetNetRound(room) {
  const g = room.game;
  const battle = Boolean(g && g.mode === 'hack');
  for (const pid of room.players) {
    const st = room.net.states.get(pid);
    if (!st) continue;
    st.targetId = null;
    st.deadline = battle ? g.startsAt + NET_TIMER_MS : 0;
    st.scanAt = 0;
  }
  sendNetStateAll(room);
  if (battle) startNetTimer(room);
  else stopNetTimer(room);
}

function endNetRound(room) {
  stopNetTimer(room);
  for (const st of room.net.states.values()) {
    st.targetId = null;
    st.deadline = 0;
  }
  sendNetStateAll(room);
}

function detachNet(room, pid) {
  const ip = room.net.ips.get(pid) || '';
  const leaverName = nameOf(pid);
  for (const [otherId, st] of room.net.states) {
    if (st.targetId === pid) {
      st.targetId = null;
      st.deadline = 0;
      netLog(room, otherId, 'disconnect', ip, leaverName + ' 已离线');
      sendNetStateWatchers(room, otherId);
    }
  }
  room.net.ips.delete(pid);
  room.net.states.delete(pid);
  if (room.players.length === 0) stopNetTimer(room);
}

// ---------------------------------------------------------------- messaging

function send(pid, obj) {
  const p = players.get(pid);
  if (p && p.ws && !p.ws.closed) p.ws.send(obj);
}

function broadcast(room, obj) {
  for (const pid of room.players) send(pid, obj);
}

function broadcastNotice(room, text, level = 'info') {
  broadcast(room, { t: 'notice', text, level });
}

function roomSnapshot(room, viewerId) {
  return {
    id: room.id,
    name: room.name,
    mode: room.mode,
    lang: room.lang,
    langLabel: content.langLabel(room.lang),
    diff: room.diff,
    status: room.status,
    hostId: room.hostId,
    maxPlayers: room.mode === 'bot' || room.mode === 'racebot' ? 2 : MAX_PLAYERS,
    practice: Boolean(room.practice),
    melee: room.melee ? { botCount: room.melee.botCount, factions: room.melee.factions } : null,
    youIp: viewerId ? room.net.ips.get(viewerId) || null : null,
    players: roomPlayers(room).map((pl) => ({
      id: pl.id,
      name: pl.name,
      host: pl.id === room.hostId,
      bot: Boolean(pl.isBot),
      faction: room.mode === 'melee' ? factionOf(room, pl.id) : null,
    })),
  };
}

function sendRoom(room) {
  for (const pid of room.players) {
    send(pid, { t: 'room', room: roomSnapshot(room, pid) });
  }
}

function summaries() {
  return Array.from(rooms.values()).map((r) => ({
    id: r.id,
    name: r.name,
    mode: r.mode,
    lang: r.lang,
    langLabel: content.langLabel(r.lang),
    diff: r.diff,
    status: r.status,
    count: r.players.filter((pid) => {
      const pl = players.get(pid);
      return pl && !pl.isBot;
    }).length,
    bot: r.mode === 'bot' || r.mode === 'racebot',
    practice: Boolean(r.practice),
    melee: Boolean(r.melee),
    botCount: r.melee ? r.melee.botCount : 0,
    factions: r.melee ? r.melee.factions : 0,
    hostName: nameOf(r.hostId),
  }));
}

let lobbyTimer = null;
function broadcastLobby() {
  if (lobbyTimer) return;
  lobbyTimer = setTimeout(() => {
    lobbyTimer = null;
    const list = summaries();
    for (const p of players.values()) {
      if (!p.roomId && !p.ws.closed) p.ws.send({ t: 'lobby', rooms: list });
    }
  }, 60);
}

function welcome(p) {
  p.ws.send({
    t: 'welcome',
    you: { id: p.id, name: p.name },
    rooms: summaries(),
    net: { urls: lanURLs(currentPort), port: currentPort },
  });
}

// ---------------------------------------------------------------- lifecycle

function onConnection(conn) {
  const player = {
    id: 'p' + ++playerSeq,
    name: '玩家' + playerSeq,
    ws: conn,
    roomId: null,
    msgWindow: 0,
  };
  players.set(player.id, player);
  conn.on('message', (raw) => onMessage(player, raw));
  conn.on('close', () => onClose(player));
  conn.send({ t: 'session', id: player.id, serverNow: Date.now() });
}

function onClose(player) {
  if (player.roomId) leaveRoom(player, { silent: true, disconnected: true });
  players.delete(player.id);
  broadcastLobby();
}

function onMessage(player, raw) {
  player.msgWindow++;
  if (player.msgWindow > 600) return; // 粗暴防刷
  setTimeout(() => player.msgWindow--, 1000);

  let msg;
  try {
    msg = JSON.parse(raw);
  } catch (_) {
    return;
  }
  if (!msg || typeof msg.t !== 'string') return;

  switch (msg.t) {
    case 'hello': {
      const name = cleanName(msg.name);
      if (name) player.name = name;
      welcome(player);
      break;
    }
    case 'rename': {
      const name = cleanName(msg.name);
      if (name) player.name = name;
      const room = currentRoom(player);
      if (room) sendRoom(room);
      broadcastLobby();
      break;
    }
    case 'createRoom':
      createRoom(player, msg);
      break;
    case 'joinRoom':
      joinRoom(player, msg);
      break;
    case 'leaveRoom':
      leaveRoom(player, {});
      break;
    case 'startGame':
      startGame(player);
      break;
    case 'raceInput':
      onRaceInput(player, msg);
      break;
    case 'hackCmd':
      onHackCmd(player, msg);
      break;
    case 'again':
      again(player);
      break;
    case 'restartVote':
      onRestartVote(player);
      break;
    case 'meleeConfig':
      onMeleeConfig(player, msg);
      break;
    case 'setFaction':
      onSetFaction(player, msg);
      break;
    case 'netScan':
      onNetScan(player);
      break;
    case 'netConnect':
      onNetConnect(player, msg);
      break;
    case 'netDisconnect':
      onNetDisconnect(player);
      break;
    case 'netLogDelete':
      onNetLogDelete(player, msg);
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------- rooms

function createRoom(p, cfg) {
  leaveRoom(p, { silent: true });
  const mode =
    cfg.mode === 'battle'
      ? 'battle'
      : cfg.mode === 'bot'
        ? 'bot'
        : cfg.mode === 'melee'
          ? 'melee'
          : cfg.mode === 'racebot'
            ? 'racebot'
            : cfg.mode === 'timedrace'
              ? 'timedrace'
              : 'race';
  const botCount = Math.max(1, Math.min(8, Number(cfg.botCount) || 4));
  const factionCount = [0, 2, 3].includes(Number(cfg.factions)) ? Number(cfg.factions) : 0;
  const room = {
    id: 'r' + ++roomSeq,
    name: cleanRoomName(cfg.name) || p.name + ' 的房间',
    hostId: p.id,
    mode,
    lang: mode === 'bot' || mode === 'battle' || mode === 'melee' ? 'hacknet' : safeLang(cfg.lang),
    diff: safeDiff(cfg.diff),
    status: 'idle',
    players: [p.id],
    game: null,
    botId: null,
    botIds: [],
    practice: mode === 'race' && Boolean(cfg.practice),
    melee: mode === 'melee' ? { botCount, factions: factionCount } : null,
    humanFactions: new Map(),
    restartVotes: new Set(),
    ipByte: 20 + ((roomSeq * 37) % 200),
    nextHost: 2,
    net: { ips: new Map(), states: new Map(), timer: null },
  };
  rooms.set(room.id, room);
  p.roomId = room.id;
  assignNet(room, p.id);

  if (mode === 'bot' || mode === 'racebot' || room.practice) {
    const botId = 'bot' + roomSeq;
    const bot = { id: botId, name: 'NEURO', ws: null, roomId: room.id, isBot: true };
    players.set(botId, bot);
    room.botId = botId;
    room.botIds = [botId];
    room.players.push(botId);
    assignNet(room, botId);
  }
  if (mode === 'melee') {
    setupMeleeBots(room);
    assignMeleeFactions(room);
  }

  sendRoom(room);
  broadcastLobby();
}

function joinRoom(p, msg) {
  const room = rooms.get(String(msg.roomId || ''));
  if (!room) {
    send(p.id, { t: 'error', text: '房间不存在或已关闭' });
    return;
  }
  if (p.roomId === room.id) {
    sendRoom(room);
    return;
  }
  if (room.mode === 'bot' || room.mode === 'racebot') {
    send(p.id, { t: 'error', text: '这是人机房间，不能加入' });
    return;
  }
  if (room.status !== 'idle') {
    send(p.id, { t: 'error', text: '该房间正在游戏中，请稍后再试' });
    return;
  }
  if (room.players.length >= MAX_PLAYERS && room.mode !== 'melee') {
    send(p.id, { t: 'error', text: '房间已满（最多 ' + MAX_PLAYERS + ' 人）' });
    return;
  }
  if (room.mode === 'melee' && roomHumans(room).length >= MAX_PLAYERS) {
    send(p.id, { t: 'error', text: '房间已满（最多 ' + MAX_PLAYERS + ' 名玩家）' });
    return;
  }
  leaveRoom(p, { silent: true });
  room.players.push(p.id);
  p.roomId = room.id;
  assignNet(room, p.id);
  if (room.mode === 'melee') assignMeleeFactions(room);
  sendRoom(room);
  broadcastLobby();
  broadcastNotice(room, p.name + ' 加入了房间', 'join');
}

function leaveRoom(p, opts = {}) {
  const room = currentRoom(p);
  if (!room) {
    p.roomId = null;
    if (!opts.silent) send(p.id, { t: 'lobby', rooms: summaries() });
    return;
  }

  const idx = room.players.indexOf(p.id);
  if (idx >= 0) room.players.splice(idx, 1);
  p.roomId = null;
  detachNet(room, p.id);
  if (room.humanFactions) room.humanFactions.delete(p.id);

  if (room.mode === 'bot' || room.mode === 'racebot') {
    if (room.botId) players.delete(room.botId);
    clearGame(room);
    stopNetTimer(room);
    rooms.delete(room.id);
    if (!opts.silent) send(p.id, { t: 'lobby', rooms: summaries() });
    broadcastLobby();
    return;
  }

  const humans = room.players.filter((pid) => {
    const pl = players.get(pid);
    return pl && !pl.isBot;
  });
  if (humans.length === 0) {
    for (const id of room.botIds || [room.botId].filter(Boolean)) players.delete(id);
    clearGame(room);
    stopNetTimer(room);
    rooms.delete(room.id);
    if (!opts.silent) send(p.id, { t: 'lobby', rooms: summaries() });
    broadcastLobby();
    return;
  }

  const g = room.game;
  if (g && !g.ended) {
    if (g.mode === 'race') {
      g.states.delete(p.id);
      sendRaceUpdate(room);
    } else if (g.mode === 'hack') {
      const st = g.states.get(p.id);
      if (st) {
        clearTimeout(st.busyTimer);
        clearTimeout(st.restoreTimer);
        if (st.meleeAlarmTimer) clearInterval(st.meleeAlarmTimer);
        if (st.memTimers) for (const timer of st.memTimers) clearTimeout(timer);
      }
      g.states.delete(p.id);
      sendHackStateAll(room);
    }
  }

  if (room.players.length === 0) {
    clearGame(room);
    rooms.delete(room.id);
    if (!opts.silent) send(p.id, { t: 'lobby', rooms: summaries() });
    broadcastLobby();
    return;
  }

  if (room.hostId === p.id) room.hostId = humans[0];
  sendRoom(room);
  if (room.status === 'results' && room.restartVotes) {
    room.restartVotes.delete(p.id);
    sendRestartState(room);
    tryStartRestart(room);
  }

  if (!opts.silent) send(p.id, { t: 'lobby', rooms: summaries() });
  broadcastLobby();
  if (!opts.disconnected) {
    broadcastNotice(room, p.name + ' 离开了房间', 'leave');
    if (room.hostId === room.players[0]) {
      // 房主转移提示（仅当确实换了人）
    }
  }
}

function clearGame(room) {
  const g = room.game;
  if (!g) return;
  clearTimeout(g.timer);
  clearTimeout(g.goTimer);
  clearTimeout(g.updateTimer);
  clearTimeout(g.restTimer);
  clearInterval(g.botTimer);
  for (const st of g.states.values()) {
    if (st.meleeAlarmTimer) clearInterval(st.meleeAlarmTimer);
  }
  room.game = null;
}

function restartKeyFor(room) {
  return room.mode === 'bot' || room.mode === 'racebot' || room.mode === 'melee' ? 'space' : 'enter';
}

function restartNeed(room) {
  return Math.max(1, roomHumans(room).length);
}

function sendRestartState(room) {
  if (!room || room.status !== 'results') return;
  broadcast(room, {
    t: 'restartState',
    votes: Array.from(room.restartVotes || []),
    need: restartNeed(room),
    key: restartKeyFor(room),
  });
}

function tryStartRestart(room) {
  if (!room || room.status !== 'results') return false;
  const need = restartNeed(room);
  if (!room.restartVotes || room.restartVotes.size < need) return false;
  clearGame(room);
  room.status = 'idle';
  room.restartVotes.clear();
  const ok = beginRoomGame(room, null);
  if (!ok) {
    room.status = 'idle';
    sendRoom(room);
    broadcastNotice(room, '玩家不足，无法重新开始', 'warn');
  }
  return ok;
}

function onRestartVote(p) {
  const room = currentRoom(p);
  if (!room || room.status !== 'results') return;
  if (!roomHumans(room).some((pl) => pl.id === p.id)) return;
  if (!room.restartVotes) room.restartVotes = new Set();
  room.restartVotes.add(p.id);
  sendRestartState(room);
  tryStartRestart(room);
}

function again(p) {
  onRestartVote(p);
}

// ---------------------------------------------------------------- game start

function startGame(p) {
  const room = currentRoom(p);
  if (!room) return;
  if (room.hostId !== p.id) {
    send(p.id, { t: 'error', text: '只有房主可以开始游戏' });
    return;
  }
  if (room.status !== 'idle') return;
  beginRoomGame(room, p.id);
}

function beginRoomGame(room, actorId) {
  const list = roomPlayers(room);
  const battleLike = room.mode === 'battle' || room.mode === 'bot' || room.mode === 'melee';
  if ((battleLike || room.mode === 'racebot') && list.length < 2) {
    if (actorId) send(actorId, { t: 'error', text: '人机/攻防模式至少需要 2 名玩家' });
    return false;
  }
  if (room.mode === 'melee' && roomHumans(room).length < 1) return false;
  if (list.length === 0) return false;

  if (room.restartVotes) room.restartVotes.clear();
  if (room.mode === 'melee') room.meleeLastDc = null;
  const now = Date.now();
  const startsAt = now + COUNTDOWN_MS;
  const timed = room.mode === 'timedrace' || room.mode === 'racebot';
  const endsAt = room.mode === 'race' ? 0 : startsAt + ROUND_MS;

  room.status = 'playing';

  if (room.mode === 'race' || room.mode === 'racebot' || room.mode === 'timedrace') {
    const snip = generator.generate(room.lang, room.diff);
    const g = {
      mode: 'race',
      timed,
      endless: room.mode === 'race',
      practice: Boolean(room.practice),
      round: 1,
      phase: 'playing',
      restUntil: 0,
      restTimer: null,
      roundWinner: null,
      text: snip.code,
      lang: snip.lang,
      title: snip.title,
      startsAt,
      endsAt,
      ended: false,
      states: new Map(),
      timer: null,
      goTimer: null,
      updateTimer: null,
      botTimer: null,
    };
    for (const pl of list) {
      g.states.set(pl.id, {
        matched: 0,
        keys: 0,
        errors: 0,
        done: false,
        finishTime: 0,
        aiNextAt: startsAt,
      });
    }
    room.game = g;
    const payload = {
      t: 'gameStart',
      mode: 'race',
      timed,
      endless: g.endless,
      practice: g.practice,
      round: g.round,
      text: g.text,
      title: g.title,
      lang: g.lang,
      langLabel: content.langLabel(g.lang),
      diff: snip.diff,
      duration: ROUND_MS,
      startsAt,
      endsAt,
      serverNow: Date.now(),
      players: list.map((pl) => ({ id: pl.id, name: pl.name, bot: Boolean(pl.isBot) })),
    };
    for (const pl of list) send(pl.id, payload);
    if (timed) {
      g.timer = setTimeout(() => endRound(room, 'timeout'), endsAt - Date.now());
    }
    g.goTimer = setTimeout(() => {
      if (room.game === g && !g.ended) broadcast(room, { t: 'go' });
    }, startsAt - Date.now());
  } else {
    startHackGame(room, list, startsAt, endsAt);
  }

  broadcastLobby();
  resetNetRound(room);
  if (room.mode === 'bot') startHackBot(room);
  if (room.mode === 'melee') startMeleeBots(room);
  if (room.mode === 'racebot') startRaceBot(room);
  if (room.mode === 'race' && room.practice) startEndlessCompanion(room);
  return true;
}

function randomPortServices() {
  const count = 2 + Math.floor(Math.random() * 3);
  const shuffled = HACK_PORT_DEFS.slice().sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((p) => p.service);
}

function startHackGame(room, list, startsAt, endsAt) {
  const g = {
    mode: 'hack',
    startsAt,
    endsAt,
    ended: false,
    states: new Map(),
    timer: null,
    goTimer: null,
    botTimer: null,
  };
  for (const pl of list) {
    const openPorts = randomPortServices();
    g.states.set(pl.id, {
      score: 0,
      targetId: null,
      known: new Set(),
      probed: new Set(),
      cracked: new Map(),
      access: new Set(),
      downloaded: new Map(),
      deleted: new Set(),
      deletedScored: new Set(),
      logWipes: new Set(),
      nodeWiped: new Set(),
      ports: new Set(openPorts),
      crackCount: 0,
      crackCounts: new Map(),
      busyUntil: 0,
      busyTimer: null,
      busyCommand: null,
      blockedUntil: 0,
      restoreTimer: null,
      meleeAlarmTimer: null,
      logDeleteAt: 0,
      memMax: 0,
      memUsed: 0,
      queue: [],
      activeMem: 0,
      memTimers: new Set(),
      lastScoreAt: 0,
      cracks: 0,
      porthacks: 0,
      downloads: 0,
      fwPassword: Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''),
      fwAnalyze: 0,
      fwSolved: false,
      decryptedTargets: new Set(),
    });
  }
  for (const [id, st] of g.states) {
    let maxOpp = 0;
    for (const [otherId, other] of g.states) {
      if (otherId !== id) maxOpp = Math.max(maxOpp, hackSequenceMem(other.ports));
    }
    if (!maxOpp) maxOpp = hackSequenceMem(st.ports);
    st.memMax = Math.max(25, Math.round(maxOpp * 0.4));
  }
  room.game = g;

  const payload = {
    t: 'gameStart',
    mode: 'hack',
    duration: ROUND_MS,
    startsAt,
    endsAt,
    serverNow: Date.now(),
    players: list.map((pl) => ({ id: pl.id, name: pl.name })),
    files: HACK_FILES.map((f) => ({ name: f.name, points: f.points })),
  };
  for (const pl of list) send(pl.id, payload);
  sendHackStateAll(room);

  g.timer = setTimeout(() => endRound(room, 'timeout'), endsAt - Date.now());
  g.goTimer = setTimeout(() => {
    if (room.game === g && !g.ended) broadcast(room, { t: 'go' });
  }, startsAt - Date.now());
}

function startHackBot(room) {
  const g = room.game;
  if (!g || !room.botId) return;
  clearInterval(g.botTimer);
  g.botTimer = setInterval(() => {
    const game = room.game;
    if (!game || game.ended || game.mode !== 'hack') {
      clearInterval(g.botTimer);
      return;
    }
    const now = Date.now();
    if (now < game.startsAt) return;
    const st = game.states.get(room.botId);
    if (!st || now < st.busyUntil || now < st.blockedUntil) return;
    if (now < (st.botNextAt || 0)) return;
    if (Math.random() < 0.12) {
      st.botMistakes = (st.botMistakes || 0) + 1;
      st.botNextAt = now + 1000 + Math.random() * 2400;
      return;
    }
    st.botNextAt = now + 220 + Math.random() * 650;
    const next = chooseBotHack(room, st);
    if (!next) return;
    startHackCommand(room, players.get(room.botId), next.cmd, next.arg, true);
  }, 400);
}

function startMeleeBots(room) {
  const g = room.game;
  if (!g || !room.botIds || !room.botIds.length) return;
  clearInterval(g.botTimer);
  g.botTimer = setInterval(() => {
    const game = room.game;
    if (!game || game.ended || game.mode !== 'hack') {
      clearInterval(g.botTimer);
      return;
    }
    const now = Date.now();
    if (now < game.startsAt) return;
    for (const botId of room.botIds) {
      const st = game.states.get(botId);
      if (!st || now < st.busyUntil || now < st.blockedUntil) continue;
      if (now < (st.botNextAt || 0)) continue;
      if (Math.random() < 0.1) {
        st.botMistakes = (st.botMistakes || 0) + 1;
        st.botNextAt = now + 900 + Math.random() * 2200;
        continue;
      }
      st.botNextAt = now + 200 + Math.random() * 700;
      const next = chooseMeleeBotHack(room, st);
      if (!next) continue;
      startHackCommand(room, players.get(botId), next.cmd, next.arg, true);
    }
  }, 450);
}

function chooseMeleeBotHack(room, st) {
  const g = room.game;
  if (!st.known.size) return { cmd: 'scan', arg: '' };

  if (!st.targetId) {
    const candidates = [...st.known].filter((id) => {
      const pl = players.get(id);
      return pl && !pl.isBot;
    });
    if (!candidates.length) return { cmd: 'scan', arg: '' };
    const load = (id) =>
      room.botIds.reduce((n, botId) => {
        const botSt = g.states.get(botId);
        return n + (botSt && botSt.targetId === id ? 1 : 0);
      }, 0);
    candidates.sort((a, b) => load(a) - load(b));
    const targetId = candidates[0];
    return { cmd: 'connect', arg: room.net.ips.get(targetId) };
  }

  const targetState = g.states.get(st.targetId);
  if (!targetState) {
    st.targetId = null;
    return { cmd: 'scan', arg: '' };
  }

  if (!st.probed.has(st.targetId)) return { cmd: 'probe', arg: '' };
  if (!targetState.fwSolved) {
    if ((targetState.fwAnalyze || 0) < 6) return { cmd: 'analyze', arg: '' };
    return { cmd: 'solve', arg: targetState.fwPassword };
  }

  const cracked = st.cracked.get(st.targetId) || new Set();
  const missing = [...targetState.ports].find((port) => !cracked.has(port));
  if (missing) {
    const def = HACK_PORT_BY_SERVICE.get(missing);
    return { cmd: def ? def.tool : 'sshcrack', arg: def ? String(def.port) : '' };
  }

  if (!st.access.has(st.targetId)) return { cmd: 'porthack', arg: '' };

  const deleted = targetState.deleted || new Set();
  const remaining = HACK_FILES.filter((f) => !deleted.has(f.name));
  if (!st.nodeWiped.has(st.targetId) && remaining.length) return { cmd: 'rm', arg: '*' };

  if (!st.logWipes.has(st.targetId)) {
    const targetNet = room.net.states.get(st.targetId);
    if (targetNet && targetNet.logs && targetNet.logs.length) return { cmd: 'rm', arg: '*' };
  }

  const other = [...st.known].find((id) => {
    if (id === st.targetId) return false;
    const pl = players.get(id);
    if (!pl || pl.isBot) return false;
    const t = g.states.get(id);
    if (!t) return false;
    return true;
  });
  if (other) return { cmd: 'connect', arg: room.net.ips.get(other) };
  return { cmd: 'scan', arg: '' };
}

function startRaceBot(room) {
  const g = room.game;
  if (!g || !room.botId) return;
  clearInterval(g.botTimer);
  const st = g.states.get(room.botId);
  if (!st) return;
  const wpm = BOT_RACE_WPM[room.diff] || 50;
  const baseDelay = 60000 / Math.max(1, wpm * 5);
  const typoChance = { easy: 0.16, medium: 0.1, hard: 0.06 }[room.diff] || 0.1;
  g.botTimer = setInterval(() => {
    if (!room.game || room.game !== g || g.ended) {
      clearInterval(g.botTimer);
      return;
    }
    const now = Date.now();
    if (now < g.startsAt) return;
    if (st.done || now < st.aiNextAt) return;

    if (Math.random() < typoChance && st.matched > 2) {
      st.keys++;
      st.errors++;
      st.matched = Math.max(0, st.matched - 1);
      st.aiNextAt = now + 180 + Math.random() * 420;
    } else {
      st.keys++;
      st.matched = Math.min(g.text.length, st.matched + 1);
      let delay = baseDelay * (0.65 + Math.random() * 0.9);
      if (Math.random() < 0.06) delay += 250 + Math.random() * 650;
      st.aiNextAt = now + delay;
    }

    if (st.matched >= g.text.length) {
      st.matched = g.text.length;
      st.done = true;
      st.finishTime = Math.max(500, now - g.startsAt);
      sendRaceUpdate(room);
      endRound(room, 'finish');
      return;
    }
    scheduleRaceUpdate(room);
  }, 80);
}

function startEndlessCompanion(room) {
  const g = room.game;
  if (!g || !g.practice || !room.botId) return;
  clearInterval(g.botTimer);
  const st = g.states.get(room.botId);
  if (!st) return;
  const wpm = BOT_RACE_WPM[room.diff] || 50;
  const baseDelay = 60000 / Math.max(1, wpm * 5);
  const typoChance = { easy: 0.16, medium: 0.1, hard: 0.06 }[room.diff] || 0.1;
  g.botTimer = setInterval(() => {
    if (!room.game || room.game !== g || g.ended) {
      clearInterval(g.botTimer);
      return;
    }
    if (g.phase === 'rest') return;
    const now = Date.now();
    if (now < g.startsAt || st.done || now < st.aiNextAt) return;

    if (Math.random() < typoChance && st.matched > 2) {
      st.keys++;
      st.errors++;
      st.matched = Math.max(0, st.matched - 1);
      st.aiNextAt = now + 180 + Math.random() * 420;
    } else {
      st.keys++;
      st.matched = Math.min(g.text.length, st.matched + 1);
      let delay = baseDelay * (0.65 + Math.random() * 0.9);
      if (Math.random() < 0.06) delay += 250 + Math.random() * 650;
      st.aiNextAt = now + delay;
    }

    if (st.matched >= g.text.length) {
      st.matched = g.text.length;
      st.done = true;
      st.finishTime = Math.max(500, now - g.startsAt);
      sendRaceUpdate(room);
      if (g.practice) {
        endRound(room, 'practice');
        return;
      }
      return;
    }
    scheduleRaceUpdate(room);
  }, 80);
}

function chooseBotHack(room, st) {
  const g = room.game;
  if (!st.known.size) return { cmd: 'scan', arg: '' };

  if (!st.targetId) {
    const knownId = [...st.known].find((id) => id !== room.botId);
    if (!knownId) return { cmd: 'scan', arg: '' };
    return { cmd: 'connect', arg: room.net.ips.get(knownId) };
  }

  const targetState = g.states.get(st.targetId);
  if (!targetState) {
    st.targetId = null;
    return { cmd: 'scan', arg: '' };
  }

  if (!st.probed.has(st.targetId)) return { cmd: 'probe', arg: '' };
  if (!targetState.fwSolved) {
    if ((targetState.fwAnalyze || 0) < 6) return { cmd: 'analyze', arg: '' };
    return { cmd: 'solve', arg: targetState.fwPassword };
  }

  const cracked = st.cracked.get(st.targetId) || new Set();
  const missing = [...targetState.ports].find((port) => !cracked.has(port));
  if (missing) {
    const def = HACK_PORT_BY_SERVICE.get(missing);
    return { cmd: def ? def.tool : 'sshcrack', arg: def ? String(def.port) : '' };
  }

  if (!st.access.has(st.targetId)) return { cmd: 'porthack', arg: '' };

  const downloaded = st.downloaded.get(st.targetId) || new Set();
  const deleted = targetState.deleted || new Set();
  const file = HACK_FILES.find((f) => !downloaded.has(f.name) && !deleted.has(f.name));
  if (file) return { cmd: 'download', arg: file.name };

  const other = [...st.known].find((id) => {
    if (id === room.botId || id === st.targetId) return false;
    const t = g.states.get(id);
    if (!t) return false;
    const done = st.downloaded.get(id) || new Set();
    const tdel = t.deleted || new Set();
    return !st.access.has(id) || HACK_FILES.some((f) => !done.has(f.name) && !tdel.has(f.name));
  });
  if (other) return { cmd: 'connect', arg: room.net.ips.get(other) };
  return { cmd: 'scan', arg: '' };
}

function hackStateOf(room, pid) {
  const g = room.game;
  const st = g && g.states.get(pid);
  if (!st) return null;
  const target = st.targetId ? players.get(st.targetId) : null;
  const targetState = target ? g.states.get(target.id) : null;
  const probed = Boolean(target && st.probed.has(target.id));
  const cracked = target ? [...(st.cracked.get(target.id) || new Set())] : [];
  const access = Boolean(target && st.access.has(target.id));
  const known = [];
  for (const id of st.known) {
    const pl = players.get(id);
    const ip = room.net.ips.get(id);
    if (pl && ip) known.push({ id, name: pl.name, ip });
  }

  return {
    t: 'hackState',
    score: st.score,
    targetId: target ? target.id : null,
    targetName: target ? target.name : null,
    targetIp: target ? room.net.ips.get(target.id) : null,
    probed,
    ports:
      probed && targetState
        ? [...targetState.ports]
            .map((service) => HACK_PORT_BY_SERVICE.get(service))
            .filter(Boolean)
            .map((p) => ({ service: p.service, port: p.port, tool: p.tool, label: p.label }))
        : [],
    cracked,
    access,
    recrack: Boolean(target && (st.crackCounts.get(target.id) || 0) > 0),
    firewall: probed && targetState
      ? {
          solved: Boolean(targetState.fwSolved),
          analyze: targetState.fwAnalyze || 0,
          total: 6,
          password: targetState.fwAnalyze >= 6 ? targetState.fwPassword : null,
          decrypted: st.decryptedTargets.has(target.id),
        }
      : null,
    files: access && targetState
      ? HACK_FILES.map((f) => ({
          path: f.path,
          name: f.name,
          points: f.points,
          content: f.encrypted && !st.decryptedTargets.has(target.id) ? '' : f.content,
          encrypted: Boolean(f.encrypted),
          decrypted: Boolean(st.decryptedTargets.has(target.id)),
          downloaded: Boolean((st.downloaded.get(target.id) || new Set()).has(f.path)),
          deleted: Boolean((targetState.deleted || new Set()).has(f.path)),
        }))
      : [],
    ownFiles: HACK_FILES.map((f) => ({
      path: f.path,
      name: f.name,
      points: f.points,
      deleted: st.deleted.has(f.path),
    })),
    known,
    busyUntil: st.busyUntil || 0,
    busyCommand: st.busyCommand || null,
    blockedUntil: st.blockedUntil || 0,
    memMax: st.memMax || 0,
    memUsed: st.memUsed || 0,
    queue: (st.queue || []).map((item) => item.cmd + (item.arg ? ' ' + item.arg : '')),
    endsAt: g.endsAt,
    board: room.players.map((id) => {
      const pl = players.get(id);
      const state = g.states.get(id);
      return {
        id,
        name: pl ? pl.name : '—',
        score: state ? state.score : 0,
        bot: Boolean(pl && pl.isBot),
        faction: room.mode === 'melee' ? factionOf(room, id) : null,
        ip: st.known.has(id) ? room.net.ips.get(id) : null,
      };
    }),
  };
}

function sendHackState(room, pid) {
  const payload = hackStateOf(room, pid);
  if (payload) send(pid, payload);
}

function sendHackStateAll(room) {
  for (const pid of room.players) sendHackState(room, pid);
}

function sendHackResult(room, p, st, cmd, arg, ok, text) {
  if (!p.ws) return;
  send(p.id, {
    t: 'hackResult',
    ok,
    text,
    cmd,
    arg,
    score: st.score,
    targetId: st.targetId,
    targetIp: st.targetId ? room.net.ips.get(st.targetId) : null,
  });
}

function onHackCmd(p, msg) {
  const room = currentRoom(p);
  if (!room || !room.game) return;
  startHackCommand(room, p, msg.cmd, msg.arg, false);
}

function hackLogOnlyRm(st, targetState, targetId) {
  if (!targetState) return false;
  if (st.nodeWiped.has(targetId)) return true;
  const deleted = targetState.deleted || new Set();
  const scored = targetState.deletedScored || new Set();
  return !HACK_FILES.some((f) => !deleted.has(f.path) && !scored.has(f.path));
}

function wipeTargetLogs(room, p, st, target) {
  const targetNet = room.net.states.get(target.id);
  if (!targetNet || !targetNet.logs.length) return 0;
  const count = targetNet.logs.length;
  targetNet.logs.length = 0;
  let gained = 0;
  if (!st.logWipes.has(target.id)) {
    st.logWipes.add(target.id);
    st.score += 20;
    st.lastScoreAt = Date.now();
    gained = 20;
    netLog(room, p.id, 'logwipe', room.net.ips.get(target.id) || '', '目标日志全部删除 +20');
  }
  sendNetStateWatchers(room, target.id);
  sendHackStateAll(room);
  const victim = players.get(target.id);
  if (victim && victim.ws) {
    send(target.id, { t: 'notice', text: '目标日志已被全部删除', level: 'error' });
  }
  return count;
}

function beginHackCommand(room, p, st, command, argument, cost, isBot, alreadyReserved) {
  const g = room.game;
  const wait = HACK_WAIT[command] || 0;
  const multiplier = isBot ? BOT_HACK_MULT[room.diff] || 1.2 : 1;
  let duration = Math.round(wait * multiplier);
  if (command === 'rm' && st.targetId && argument === '*') {
    const targetState = g.states.get(st.targetId);
    if (hackLogOnlyRm(st, targetState, st.targetId)) {
      const targetNet = room.net.states.get(st.targetId);
      duration = Math.max(duration, 2500 + 2000 * (targetNet ? targetNet.logs.length : 0));
    }
  }
  const now = Date.now();
  if (!alreadyReserved) st.memUsed += cost;
  st.activeMem = cost;
  st.busyUntil = now + duration;
  st.busyCommand = { cmd: command, arg: argument };
  if (!isBot) {
    send(p.id, { t: 'hackStart', cmd: command, arg: argument, endsAt: st.busyUntil, serverNow: Date.now() });
  }
  sendHackState(room, p.id);

  st.busyTimer = setTimeout(() => {
    if (!room.game || room.game !== g || g.ended) return;
    st.busyUntil = 0;
    st.busyCommand = null;
    st.activeMem = 0;
    applyHackCommand(room, p, st, command, argument);
    if (command === 'porthack') {
      releaseHackMem(room, p, st, cost, MEM_RELEASE_MS);
    } else {
      st.memUsed = Math.max(0, st.memUsed - cost);
      sendHackState(room, p.id);
    }
    startNextQueued(room, p);
  }, duration);
}

function releaseHackMem(room, p, st, cost, delay) {
  if (!cost) return;
  const timer = setTimeout(() => {
    st.memTimers.delete(timer);
    st.memUsed = Math.max(0, st.memUsed - cost);
    sendHackState(room, p.id);
  }, delay);
  st.memTimers.add(timer);
}

function startNextQueued(room, p) {
  const g = room.game;
  if (!g || g.ended) return;
  const st = g.states.get(p.id);
  if (!st || st.busyUntil || !st.queue.length) return;
  const next = st.queue.shift();
  beginHackCommand(room, p, st, next.cmd, next.arg, next.cost, false, true);
}

function doHackDisconnect(room, p, st) {
  const oldTargetId = st.targetId;
  if (room.mode === 'melee' && oldTargetId) {
    const target = players.get(oldTargetId);
    if (target && target.isBot) {
      const now = Date.now();
      const prior = ((room.meleeLastDc && room.meleeLastDc.bots) || []).filter((b) => now - b.at < 15000);
      room.meleeLastDc = {
        at: now,
        bots: [...prior.filter((b) => b.id !== oldTargetId), { id: oldTargetId, name: target.name, at: now }],
      };
    }
  }
  st.targetId = null;
  if (oldTargetId && room.game && room.game.states.has(oldTargetId)) {
    beginRecrack(room, oldTargetId, '断开连接');
  }
  const netSt = room.net.states.get(p.id);
  if (netSt && netSt.targetId) {
    netSt.targetId = null;
    sendNetState(room, p.id);
  }
}

function startHackCommand(room, p, cmd, arg, isBot) {
  const g = room.game;
  if (!g || g.ended || g.mode !== 'hack' || !p) return;
  const st = g.states.get(p.id);
  if (!st) return;
  const now = Date.now();
  if (now < g.startsAt) return;

  const command = String(cmd || '').toLowerCase() === 'dc'
    ? 'disconnect'
    : String(cmd || '').toLowerCase();
  const argument = String(arg || '').trim();

  if (st.blockedUntil && now < st.blockedUntil) {
    if (!isBot) {
      sendHackResult(
        room,
        p,
        st,
        command,
        argument,
        false,
        '系统文件被删除，输入锁定 ' + Math.ceil((st.blockedUntil - now) / 1000) + ' 秒'
      );
    }
    return;
  }

  if (command === 'help') {
    sendHackResult(room, p, st, command, argument, true, HACK_HELP.join('\n'));
    return;
  }
  if (command === 'clear') return;

  const wait = HACK_WAIT[command];
  if (wait === undefined) {
    sendHackResult(room, p, st, command, argument, false, '未知指令，输入 help');
    return;
  }
  if ((command === 'download' || command === 'rm') && !argument) {
    sendHackResult(room, p, st, command, argument, false, '用法: ' + command + ' <file>' + (command === 'rm' ? ' 或 rm *' : ''));
    return;
  }
  if (HACK_CMD_PORT.has(command)) {
    const service = HACK_CMD_PORT.get(command);
    const def = HACK_PORT_BY_SERVICE.get(service);
    const port = Number(argument);
    if (!argument) {
      sendHackResult(room, p, st, command, argument, false,
        '用法: ' + command + ' <端口号>，例如 ' + command + ' ' + (def ? def.port : '21'));
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      sendHackResult(room, p, st, command, argument, false,
        '端口号无效: ' + argument + '，请输入 1–65535 的数字');
      return;
    }
    if (def && port !== def.port) {
      sendHackResult(room, p, st, command, argument, false,
        '端口 ' + port + ' 与 ' + def.label + ' 工具不匹配，' + def.label + ' 使用 ' + def.port);
      return;
    }
  }
  if (command === 'disconnect' && !st.busyUntil) {
    doHackDisconnect(room, p, st);
    sendHackResult(room, p, st, command, argument, true, '已断开当前目标');
    sendHackState(room, p.id);
    return;
  }

  const cost = HACK_MEM[command] || 0;
  if (st.memUsed + cost > st.memMax) {
    if (!isBot) {
      sendHackResult(
        room,
        p,
        st,
        command,
        argument,
        false,
        '内存不足：' + st.memUsed + '/' + st.memMax + '，等待释放后再输入'
      );
    }
    return;
  }

  if (st.busyUntil && now < st.busyUntil) {
    st.memUsed += cost;
    st.queue.push({ cmd: command, arg: argument, cost });
    if (!isBot) {
      send(p.id, {
        t: 'hackQueue',
        cmd: command,
        arg: argument,
        position: st.queue.length,
        memUsed: st.memUsed,
        memMax: st.memMax,
      });
    }
    sendHackState(room, p.id);
    return;
  }

  beginHackCommand(room, p, st, command, argument, cost, isBot);
}

function applyHackCommand(room, p, st, cmd, arg) {
  const g = room.game;
  if (!g || g.ended) return;
  if (cmd === 'disconnect') {
    doHackDisconnect(room, p, st);
    sendHackResult(room, p, st, cmd, arg, true, '已断开当前目标');
    sendHackStateAll(room);
    return;
  }
  const now = Date.now();
  const target = st.targetId ? players.get(st.targetId) : null;
  const targetState = target ? g.states.get(target.id) : null;
  const targetIp = target ? room.net.ips.get(target.id) : '';
  let ok = false;
  let text = '';

  const addScore = (points, kind, label) => {
    st.score += points;
    st.lastScoreAt = now;
    netLog(room, p.id, kind, targetIp, label);
    sendNetState(room, p.id);
  };

  if (cmd === 'scan') {
    const candidates = room.players.filter(
      (id) => id !== p.id && !st.known.has(id) && players.get(id)
    );
    if (!candidates.length) {
      text = '扫描完成：没有新的节点';
    } else {
      const id = candidates[Math.floor(Math.random() * candidates.length)];
      st.known.add(id);
      const pl = players.get(id);
      text = '发现节点 ' + (pl ? pl.name : id) + '  ' + room.net.ips.get(id);
      netLog(room, p.id, 'scan', room.net.ips.get(id), '扫描到节点 ' + (pl ? pl.name : id));
      sendNetState(room, p.id);
      ok = true;
    }
  } else if (cmd === 'connect') {
    const ip = arg;
    let targetId = null;
    for (const id of st.known) {
      if (room.net.ips.get(id) === ip) {
        targetId = id;
        break;
      }
    }
    if (!targetId) {
      text = '未扫描到该 IP，先 scan';
    } else if (targetId === p.id) {
      text = '不能接入自己的节点';
    } else if (!canHackTarget(room, p.id, targetId)) {
      text = '不能攻击同阵营玩家';
    } else if (!g.states.has(targetId)) {
      text = '目标不存在';
    } else {
      st.targetId = targetId;
      const pl = players.get(targetId);
      text = '已接入 ' + (pl ? pl.name : targetId) + '  ' + ip;
      netLog(room, p.id, 'connect', ip, '接入 ' + (pl ? pl.name : targetId));
      const netSt = room.net.states.get(p.id);
      if (netSt) {
        netSt.targetId = targetId;
        netSt.known.add(targetId);
      }
      const targetNet = room.net.states.get(targetId);
      if (targetNet) targetNet.known.add(p.id);
      netLog(room, targetId, 'incoming', room.net.ips.get(p.id) || '', p.name + ' 接入了你的节点');
      sendNetState(room, p.id);
      sendNetStateWatchers(room, targetId);
      ok = true;
    }
  } else if (cmd === 'probe') {
    if (!target || !targetState) {
      text = '没有目标';
    } else {
      st.probed.add(target.id);
      const ports = [...targetState.ports]
        .map((service) => HACK_PORT_BY_SERVICE.get(service))
        .filter(Boolean)
        .map((p) => p.port + '/' + p.label);
      text = '目标开放端口: ' + ports.join(' ') + '\n防火墙: ' + (targetState.fwSolved ? '已关闭' : '启用（analyze ×6 → solve <密码>）');
      netLog(room, p.id, 'scan', targetIp, '探测端口 ' + ports.join(' '));
      sendNetState(room, p.id);
      ok = true;
    }
  } else if (cmd === 'analyze') {
    if (!target || !targetState) {
      text = '没有目标';
    } else if (!st.probed.has(target.id)) {
      text = '先 probe 探测端口与防火墙';
    } else if (targetState.fwSolved) {
      text = '防火墙已经关闭';
    } else if (targetState.fwAnalyze >= 6) {
      text = '分析完成。输入 solve <密码>：' + targetState.fwPassword;
    } else {
      targetState.fwAnalyze++;
      const shown = targetState.fwPassword.slice(0, targetState.fwAnalyze) +
        '_'.repeat(6 - targetState.fwAnalyze);
      text = 'analyze 防火墙 ' + targetState.fwAnalyze + '/6  [' + shown + ']';
      if (targetState.fwAnalyze >= 6) text += '\n密码解析完成：' + targetState.fwPassword;
      netLog(room, p.id, 'scan', targetIp, 'analyze 防火墙 ' + targetState.fwAnalyze + '/6');
      sendNetState(room, p.id);
      ok = true;
    }
  } else if (cmd === 'solve') {
    if (!target || !targetState) {
      text = '没有目标';
    } else if (!st.probed.has(target.id)) {
      text = '先 probe 探测端口与防火墙';
    } else if (targetState.fwSolved) {
      text = '防火墙已经关闭';
    } else if ((arg || '').toUpperCase() !== targetState.fwPassword) {
      text = 'solve 失败：密码不正确（使用 analyze 解析）';
    } else {
      targetState.fwSolved = true;
      text = 'solve 成功：防火墙已瘫痪';
      netLog(room, p.id, 'scan', targetIp, 'solve 防火墙成功');
      sendNetState(room, p.id);
      ok = true;
    }
  } else if (HACK_CMD_PORT.has(cmd)) {
    const service = HACK_CMD_PORT.get(cmd);
    const def = HACK_PORT_BY_SERVICE.get(service);
    if (!target || !targetState) {
      text = '没有目标';
    } else if (!st.probed.has(target.id)) {
      text = '先 probe 探测端口';
    } else if (!targetState.ports.has(service)) {
      text = (def ? def.port + '/' + def.label : service) + ' 端口未开放，破解失败';
    } else {
      const set = st.cracked.get(target.id) || new Set();
      if (set.has(service)) {
        text = (def ? def.port + '/' + def.label : service) + ' 端口已经破解';
      } else {
        set.add(service);
        st.cracked.set(target.id, set);
        st.cracks++;
        const firstCrack = (st.crackCounts.get(target.id) || 0) === 0;
        if (firstCrack) {
          addScore(10, 'crack', '破解 ' + (def ? def.port + '/' + def.label : service) + ' 端口');
        }
        netLog(
          room,
          target.id,
          'crack',
          room.net.ips.get(p.id) || '',
          p.name + ' 破解端口 ' + (def ? def.port + '/' + def.label : service)
        );
        sendNetStateWatchers(room, target.id);
        text = (def ? def.port + '/' + def.label : service) + ' 端口破解成功' + (firstCrack ? ' +10' : '（再次破解，端口不计分）');
        ok = true;
      }
    }
  } else if (cmd === 'porthack') {
    if (!target || !targetState) {
      text = '没有目标';
    } else if (!st.probed.has(target.id)) {
      text = '先 probe 探测端口';
    } else {
      const cracked = st.cracked.get(target.id) || new Set();
      const missing = [...targetState.ports].filter((service) => !cracked.has(service));
      if (missing.length) {
        text =
          '仍有端口未破解: ' +
          missing
            .map((service) => {
              const def = HACK_PORT_BY_SERVICE.get(service);
              return def ? def.port + '/' + def.label : service;
            })
            .join(' ');
      } else if (!targetState.fwSolved) {
        text = '防火墙仍启用：先 analyze ×6，再 solve <密码>';
      } else if (st.access.has(target.id)) {
        text = '已经取得过该节点访问权';
      } else {
        const recrack = (st.crackCounts.get(target.id) || 0) > 0;
        st.access.add(target.id);
        st.porthacks++;
        st.crackCounts.set(target.id, (st.crackCounts.get(target.id) || 0) + 1);
        targetState.crackCount++;
        addScore(25, 'porthack', 'Porthack 成功');
        netLog(
          room,
          target.id,
          'porthack',
          room.net.ips.get(p.id) || '',
          p.name + ' Porthack 成功'
        );
        sendNetStateWatchers(room, target.id);
        text = recrack
          ? '再次破解进入文件层 +25（端口已重置）'
          : 'Porthack 成功，文件系统已开放 +25';
        ok = true;
      }
    }
  } else if (cmd === 'ls') {
    if (!target || !st.access.has(target.id)) {
      text = '需要先 porthack 取得访问权';
    } else {
      const deleted = targetState.deleted || new Set();
      const remaining = HACK_FILES.filter((f) => !deleted.has(f.path));
      text = remaining.length
        ? remaining.map((f) => f.path + '  ' + f.points + 'pts').join('\n')
        : '目标文件已全部删除';
      ok = true;
    }
  } else if (cmd === 'rm') {
    if (!target || !st.access.has(target.id)) {
      text = '需要先 porthack 取得访问权';
    } else if (!targetState) {
      text = '目标不存在';
    } else if (hackLogOnlyRm(st, targetState, target.id)) {
      if (arg !== '*') {
        text = '第二次删除只能使用 rm * 删除 /log 全部文件';
      } else {
        const scoredAlready = st.logWipes.has(target.id);
        const count = wipeTargetLogs(room, p, st, target);
        if (!count) {
          text = '目标没有可删除的日志';
        } else {
          text = '删除 /log 全部 ' + count + ' 个文件' + (scoredAlready ? '' : ' +20');
          ok = true;
        }
      }
    } else {
      const deleted = targetState.deleted || new Set();
      const scored = targetState.deletedScored || new Set();
      targetState.deleted = deleted;
      targetState.deletedScored = scored;
      const remaining = HACK_FILES.filter((f) => !deleted.has(f.path) && !scored.has(f.path));
      if (!remaining.length) {
        text = '目标文件已全部删除或擦除过';
      } else {
        let files = null;
        if (arg === '*') {
          files = remaining;
        } else {
          const file = findHackFile(arg);
          if (!file) {
            text = '文件不存在: ' + arg;
          } else if (scored.has(file.path)) {
            text = '该文件已经被擦除过: ' + file.path;
          } else if (deleted.has(file.path)) {
            text = '该文件已被删除: ' + file.path;
          } else {
            files = [file];
          }
        }
        if (files) {
          let gain = 0;
          const names = [];
          for (const file of files) {
            deleted.add(file.path);
            scored.add(file.path);
            gain += file.points;
            names.push(file.path);
          }
          st.nodeWiped.add(target.id);
          st.score += gain;
          st.lastScoreAt = now;
          targetState.score = Math.max(0, targetState.score - gain);
          const melee = room.mode === 'melee';
          const lock = Math.min(melee ? 7500 : 15000, (melee ? 2500 : 5000) * files.length);
          targetState.blockedUntil = Math.max(targetState.blockedUntil || 0, now + lock);
          clearTimeout(targetState.restoreTimer);
          targetState.restoreTimer = setTimeout(() => restoreNodeFiles(room, target.id), lock);
          if (melee) startMeleeAlarm(room, target.id, lock);
          const attackerIp = room.net.ips.get(p.id) || '';
          netLog(room, p.id, 'rm', targetIp, '删除 ' + names.join(', ') + ' +' + gain);
          netLog(
            room,
            target.id,
            'deleted',
            attackerIp,
            p.name + ' 删除系统文件 ' + names.join(', ') + ' -' + gain
          );
          sendNetStateWatchers(room, target.id);
          const victim = players.get(target.id);
          if (victim && victim.ws) {
            send(target.id, {
              t: 'notice',
              text: '系统文件被删除：-' + gain + ' 分，输入锁定 ' + Math.ceil(lock / 1000) + ' 秒',
              level: 'error',
            });
          }
          text =
            '删除 ' + names.join(', ') + ' +' + gain +
            '；目标 -' + gain + '，输入锁定 ' + Math.ceil(lock / 1000) + 's';
          ok = true;
        }
      }
    }
  } else if (cmd === 'cat') {
    if (!target || !st.access.has(target.id)) {
      text = '需要先 porthack 取得访问权';
    } else {
      const file = findHackFile(arg);
      if (!file) {
        text = '文件不存在: ' + (arg || '(空)');
      } else if (file.encrypted && !st.decryptedTargets.has(target.id)) {
        text = '#DEC_ENC:: 文件已加密，先 cat /home/notes.txt 找密码，再 decypher /home/secret.dec <密码>';
      } else {
        text = file.content || '';
        ok = true;
      }
    }
  } else if (cmd === 'decypher') {
    if (!target || !st.access.has(target.id)) {
      text = '需要先 porthack 取得访问权';
    } else {
      const bits = (arg || '').split(/\s+/).filter(Boolean);
      if (bits.length < 2) {
        text = '用法: decypher <文件> <密码>';
      } else if (bits[0] !== '/home/secret.dec' && bits[0] !== 'secret.dec') {
        text = '该文件不需要 DEC 解密';
      } else if (bits[1] !== 'ghost') {
        text = 'decypher 失败：密码不正确';
      } else {
        st.decryptedTargets.add(target.id);
        text = 'decypher 成功：/home/secret.dec 已解密，可 download';
        netLog(room, p.id, 'download', targetIp, 'decypher secret.dec');
        ok = true;
      }
    }
  } else if (cmd === 'download') {
    if (!target || !st.access.has(target.id)) {
      text = '需要先 porthack 取得访问权';
    } else {
      const deleted = (targetState && targetState.deleted) || new Set();
      const set = st.downloaded.get(target.id) || new Set();
      let files = null;
      if (arg === '*') {
        files = HACK_FILES.filter((f) => !deleted.has(f.path) && !set.has(f.path) &&
          (!f.encrypted || st.decryptedTargets.has(target.id)));
      } else {
        const file = findHackFile(arg);
        if (!file) {
          text = '文件不存在: ' + arg;
        } else if (deleted.has(file.path)) {
          text = file.path + ' 已被删除';
        } else if (set.has(file.path)) {
          text = file.path + ' 已经下载过';
        } else if (file.encrypted && !st.decryptedTargets.has(target.id)) {
          text = file.path + ' 已加密，先 decypher';
        } else {
          files = [file];
        }
      }
      if (files) {
        if (!files.length) {
          text = '没有可下载的文件';
        } else {
          let gain = 0;
          const names = [];
          for (const file of files) {
            set.add(file.path);
            gain += file.points;
            names.push(file.path);
          }
          st.downloaded.set(target.id, set);
          st.downloads += files.length;
          addScore(gain, 'download', '下载 ' + names.join(', '));
          text = '下载 ' + names.join(', ') + ' +' + gain;
          ok = true;
        }
      }
    }
  }

  sendHackResult(room, p, st, cmd, arg, ok, text);
  sendHackStateAll(room);
}

function beginRecrack(room, targetId, reason) {
  const g = room.game;
  if (!g || g.mode !== 'hack' || g.ended) return;
  const targetState = g.states.get(targetId);
  if (!targetState) return;
  targetState.ports = new Set(randomPortServices());
  targetState.fwPassword = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  targetState.fwAnalyze = 0;
  targetState.fwSolved = false;
  for (const st of g.states.values()) {
    st.probed.delete(targetId);
    st.cracked.delete(targetId);
    st.access.delete(targetId);
  }
  netLog(
    room,
    targetId,
    'recrack',
    '',
    '再次破解阶段：端口与端口号已重置' + (reason ? '（' + reason + '）' : '')
  );
  sendHackStateAll(room);
}

function stopMeleeAlarm(room, targetId) {
  const g = room.game;
  const st = g && g.states.get(targetId);
  if (st && st.meleeAlarmTimer) {
    clearInterval(st.meleeAlarmTimer);
    st.meleeAlarmTimer = null;
  }
  const victim = players.get(targetId);
  if (victim && victim.ws) send(targetId, { t: 'meleeAlarm', active: false, bots: [] });
}

function startMeleeAlarm(room, targetId, lockMs) {
  if (room.mode !== 'melee') return;
  const g = room.game;
  const st = g && g.states.get(targetId);
  if (!st) return;
  stopMeleeAlarm(room, targetId);
  const bots = ((room.meleeLastDc && room.meleeLastDc.bots) || []).slice();
  if (!bots.length) {
    for (const botId of room.botIds || []) {
      const botSt = g.states.get(botId);
      const bot = players.get(botId);
      if (botSt && botSt.targetId === targetId && bot) {
        bots.push({ id: botId, name: bot.name, at: Date.now() });
      }
    }
  }
  if (!bots.length) return;
  const until = Date.now() + lockMs;
  const emit = () => {
    if (room.game !== g || targetId === undefined) return;
    const victim = players.get(targetId);
    if (!victim || !victim.ws) return;
    if (Date.now() >= until) {
      stopMeleeAlarm(room, targetId);
      return;
    }
    send(targetId, {
      t: 'meleeAlarm',
      active: true,
      until,
      bots: bots.map((b) => ({
        id: b.id,
        name: b.name,
        ip: room.net.ips.get(b.id) || b.ip || '',
      })),
    });
  };
  emit();
  st.meleeAlarmTimer = setInterval(emit, 2500);
}

function restoreNodeFiles(room, targetId) {
  const g = room.game;
  if (!g || g.ended) return;
  const st = g.states.get(targetId);
  if (!st) return;
  stopMeleeAlarm(room, targetId);
  st.deleted.clear();
  st.blockedUntil = 0;
  st.restoreTimer = null;
  beginRecrack(room, targetId, '删除冷却恢复');
  sendHackStateAll(room);
  const victim = players.get(targetId);
  if (victim && victim.ws) {
    send(targetId, { t: 'notice', text: '惩罚结束，重要文件已恢复', level: 'info' });
  }
}

function raceWpm(g, st, now) {
  const end = g.endsAt || now;
  const ms = Math.max(1, Math.min(now, end) - g.startsAt);
  const mins = ms / 60000;
  return Math.max(0, Math.round(st.matched / 5 / Math.max(mins, 0.0001)));
}

function scheduleRaceUpdate(room) {
  const g = room.game;
  if (!g || g.mode !== 'race' || g.ended || g.updateTimer) return;
  g.updateTimer = setTimeout(() => {
    g.updateTimer = null;
    sendRaceUpdate(room);
  }, 70);
}

function sendRaceUpdate(room) {
  const g = room.game;
  if (!g || g.mode !== 'race' || g.ended || g.phase === 'rest') return;
  const now = Date.now();
  const list = room.players.map((pid) => {
    const st = g.states.get(pid);
    if (!st) return null;
    return {
      id: pid,
      matched: st.matched,
      wpm: st.done
        ? Math.round(g.text.length / 5 / Math.max(st.finishTime / 60000, 0.0001))
        : raceWpm(g, st, now),
      done: st.done,
    };
  }).filter(Boolean);
  broadcast(room, { t: 'raceUpdate', players: list });
}

function buildRaceRows(room, g, now) {
  const rows = room.players.map((pid) => {
    const pl = players.get(pid);
    if (!pl) return null;
    const st = g.states.get(pid) || { matched: 0, keys: 0, errors: 0, done: false, finishTime: 0 };
    const acc = st.keys > 0 ? Math.max(0, (st.keys - st.errors) / st.keys) : 1;
    return {
      id: pid,
      name: pl.name,
      done: st.done,
      matched: st.matched,
      total: g.text.length,
      wpm: st.done
        ? Math.round(g.text.length / 5 / Math.max(st.finishTime / 60000, 0.0001))
        : raceWpm(g, st, now),
      acc: Math.round(acc * 100),
      finishTime: st.finishTime,
    };
  }).filter(Boolean);

  rows.sort((a, b) => {
    if (a.done && b.done) return a.finishTime - b.finishTime;
    if (a.done !== b.done) return a.done ? -1 : 1;
    return b.matched - a.matched;
  });
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

function endEndlessRound(room, winnerId, now) {
  const g = room.game;
  if (!g || g.mode !== 'race' || !g.endless || g.phase !== 'playing') return;
  g.phase = 'rest';
  g.restUntil = now + 5000;
  g.roundWinner = winnerId;
  clearTimeout(g.updateTimer);
  g.updateTimer = null;
  clearTimeout(g.goTimer);
  g.goTimer = null;
  const rows = buildRaceRows(room, g, now);
  broadcast(room, {
    t: 'endlessRest',
    round: g.round,
    winnerId,
    winnerName: nameOf(winnerId),
    results: rows,
    restUntil: g.restUntil,
    restMs: 5000,
  });
  g.restTimer = setTimeout(() => startEndlessRound(room), 5000);
}

function startEndlessRound(room) {
  const g = room.game;
  if (!g || g.mode !== 'race' || !g.endless || g.phase !== 'rest') return;
  const now = Date.now();
  const snip = generator.generate(room.lang, room.diff);
  g.phase = 'playing';
  g.ended = false;
  g.round += 1;
  g.text = snip.code;
  g.lang = snip.lang;
  g.title = snip.title;
  g.startsAt = now + 700;
  g.endsAt = 0;
  g.restUntil = 0;
  g.roundWinner = null;
  g.restTimer = null;
  for (const st of g.states.values()) {
    st.matched = 0;
    st.keys = 0;
    st.errors = 0;
    st.done = false;
    st.finishTime = 0;
    st.aiNextAt = g.startsAt;
  }
  const payload = {
    t: 'gameStart',
    mode: 'race',
    timed: false,
    endless: true,
    round: g.round,
    text: g.text,
    title: g.title,
    lang: g.lang,
    langLabel: content.langLabel(g.lang),
    diff: snip.diff,
    duration: ROUND_MS,
    startsAt: g.startsAt,
    endsAt: 0,
    serverNow: Date.now(),
    players: room.players.map((pid) => {
      const pl = players.get(pid);
      return { id: pid, name: pl ? pl.name : pid, bot: Boolean(pl && pl.isBot) };
    }),
  };
  for (const pid of room.players) send(pid, payload);
  g.goTimer = setTimeout(() => {
    if (room.game === g && !g.ended && g.phase === 'playing') broadcast(room, { t: 'go' });
  }, g.startsAt - Date.now());
}

function onRaceInput(p, msg) {
  const room = currentRoom(p);
  const g = room && room.game;
  if (!g || g.mode !== 'race' || g.ended || g.phase === 'rest') return;
  const now = Date.now();
  if (now < g.startsAt) return;

  const st = g.states.get(p.id);
  if (!st || st.done) return;

  const input = typeof msg.input === 'string' ? msg.input.slice(0, g.text.length) : '';
  let matched = 0;
  while (matched < input.length && input[matched] === g.text[matched]) matched++;

  st.matched = matched;
  st.keys = clampInt(msg.keys, 0, 1e6);
  st.errors = clampInt(msg.errors, 0, 1e6);

  if (matched === g.text.length) {
    st.done = true;
    st.finishTime = Math.max(500, now - g.startsAt);
    if (g.practice) {
      endRound(room, 'practice');
    } else if (g.endless) {
      endEndlessRound(room, p.id, now);
    } else {
      endRound(room, 'finish');
    }
    return;
  }
  scheduleRaceUpdate(room);
}

// ---------------------------------------------------------------- net actions

function playerIdByIp(room, ip) {
  for (const [pid, value] of room.net.ips) {
    if (value === ip) return pid;
  }
  return null;
}

function onNetScan(p) {
  const room = currentRoom(p);
  if (!room || room.status !== 'playing' || !room.game) return;
  const st = room.net.states.get(p.id);
  if (!st) return;

  const now = Date.now();
  if (now < st.scanAt) {
    send(p.id, {
      t: 'error',
      text: '扫描器冷却中，还需 ' + Math.ceil((st.scanAt - now) / 1000) + ' 秒',
    });
    return;
  }
  st.scanAt = now + NET_SCAN_MS;

  const candidates = room.players.filter(
    (id) => id !== p.id && !st.known.has(id) && players.get(id)
  );
  if (!candidates.length) {
    netLog(room, p.id, 'scan', '', '扫描完成：没有新的节点');
    sendNetState(room, p.id);
    return;
  }

  const targetId = candidates[Math.floor(Math.random() * candidates.length)];
  const ip = room.net.ips.get(targetId);
  st.known.add(targetId);
  netLog(room, p.id, 'scan', ip, '扫描到节点 ' + nameOf(targetId));
  sendNetState(room, p.id);
}

function onNetConnect(p, msg) {
  const room = currentRoom(p);
  if (!room || room.status !== 'playing' || !room.game) return;
  const st = room.net.states.get(p.id);
  if (!st) return;

  const ip = String(msg.ip || '').trim();
  const targetId = playerIdByIp(room, ip);
  if (!targetId) {
    send(p.id, { t: 'error', text: 'IP 不存在：' + (ip || '(空)') });
    return;
  }
  if (targetId === p.id) {
    send(p.id, { t: 'error', text: '不能接入自己的 IP' });
    return;
  }
  if (!canHackTarget(room, p.id, targetId)) {
    send(p.id, { t: 'error', text: '不能接入同阵营玩家' });
    return;
  }
  const target = players.get(targetId);
  if (!target) {
    send(p.id, { t: 'error', text: '目标不在线' });
    return;
  }
  if (room.game.mode === 'hack') {
    const targetState = room.game.states.get(targetId);
    if (!targetState) {
      send(p.id, { t: 'error', text: '目标已被淘汰' });
      return;
    }
  }

  const oldTarget = st.targetId;
  const isRenew = oldTarget === targetId;
  if (oldTarget && oldTarget !== targetId) {
    netLog(room, oldTarget, 'disconnect', room.net.ips.get(p.id), p.name + ' 断开了接入');
    sendNetState(room, oldTarget);
  }

  st.targetId = targetId;
  st.known.add(targetId);
  if (room.game.mode === 'hack') st.deadline = Date.now() + NET_TIMER_MS;

  const targetNet = room.net.states.get(targetId);
  if (targetNet) targetNet.known.add(p.id);

  netLog(room, p.id, 'connect', ip, isRenew ? '重新接入 ' + target.name : '接入 ' + target.name);
  if (!isRenew) {
    netLog(room, targetId, 'incoming', room.net.ips.get(p.id), p.name + ' 接入了你的节点');
  }

  sendNetState(room, p.id);
  if (!isRenew) {
    sendNetStateWatchers(room, targetId);
    send(targetId, {
      t: 'notice',
      text: p.name + ' 接入了你的节点，来源 IP 已记录',
      level: 'info',
    });
  }
}

function onNetDisconnect(p) {
  const room = currentRoom(p);
  if (!room || !room.game) return;
  const st = room.net.states.get(p.id);
  if (!st || !st.targetId) return;

  const targetId = st.targetId;
  if (room.mode === 'melee') {
    const target = players.get(targetId);
    if (target && target.isBot) {
      const now = Date.now();
      const prior = ((room.meleeLastDc && room.meleeLastDc.bots) || []).filter((b) => now - b.at < 15000);
      room.meleeLastDc = {
        at: now,
        bots: [...prior.filter((b) => b.id !== targetId), { id: targetId, name: target.name, at: now }],
      };
    }
  }
  st.targetId = null;
  if (room.game && room.game.mode === 'hack' && room.game.states.has(targetId)) {
    beginRecrack(room, targetId, '断开连接');
  }
  if (room.game.mode === 'hack') st.deadline = Date.now() + NET_TIMER_MS;
  netLog(room, targetId, 'disconnect', room.net.ips.get(p.id), p.name + ' 断开了接入');
  sendNetState(room, p.id);
  sendNetStateWatchers(room, targetId);
}

function onNetLogDelete(p, msg) {
  const room = currentRoom(p);
  if (!room || !room.game) return;
  const st = room.net.states.get(p.id);
  if (!st) return;
  const gs = room.game.mode === 'hack' ? room.game.states.get(p.id) : null;

  const scope = msg.scope === 'target' ? 'target' : 'own';
  let list = null;
  let ownerId = p.id;

  if (scope === 'own') {
    list = st.logs;
  } else {
    if (!st.targetId) return;
    const targetNet = room.net.states.get(st.targetId);
    if (!targetNet) return;
    list = targetNet.logs;
    ownerId = st.targetId;
  }

  if (gs) {
    const now = Date.now();
    if (!gs.logWipes) gs.logWipes = new Set();
    if (!gs.logDeleteAt) gs.logDeleteAt = 0;
    if (msg.all || (gs.logDeleteAt && now < gs.logDeleteAt)) {
      send(p.id, {
        t: 'error',
        text: '日志删除需要每条等待 2 秒，请逐条删除',
      });
      return;
    }
    gs.logDeleteAt = now + 2000;
  }

  const before = list.length;
  if (msg.all) {
    list.length = 0;
  } else if (Array.isArray(msg.ids)) {
    const ids = new Set(msg.ids.slice(0, 40));
    for (let i = list.length - 1; i >= 0; i--) {
      if (ids.has(list[i].id)) list.splice(i, 1);
    }
  }

  if (gs && scope === 'target' && before > 0 && list.length === 0 && !gs.logWipes.has(ownerId)) {
    gs.logWipes.add(ownerId);
    gs.score += 20;
    gs.lastScoreAt = Date.now();
    netLog(room, p.id, 'logwipe', room.net.ips.get(ownerId) || '', '目标日志全部删除 +20');
    sendHackStateAll(room);
    send(p.id, { t: 'notice', text: '目标日志已全部删除 +20', level: 'info' });
  }

  sendNetState(room, p.id);
  sendNetState(room, ownerId);
  for (const [pid, s] of room.net.states) {
    if (pid !== p.id && pid !== ownerId && s.targetId === ownerId) {
      sendNetState(room, pid);
    }
  }
}

// ---------------------------------------------------------------- endings

function endRound(room, reason) {
  const g = room.game;
  if (!g || g.ended) return;
  g.ended = true;
  clearTimeout(g.timer);
  clearTimeout(g.goTimer);
  clearTimeout(g.updateTimer);
  clearTimeout(g.restTimer);
  clearInterval(g.botTimer);
  if (g.states) {
    for (const st of g.states.values()) {
      clearTimeout(st.busyTimer);
      clearTimeout(st.restoreTimer);
      if (st.meleeAlarmTimer) clearInterval(st.meleeAlarmTimer);
      if (st.memTimers) for (const timer of st.memTimers) clearTimeout(timer);
    }
  }
  room.game = null;
  room.status = 'results';

  if (g.mode === 'race') {
    const rows = room.players.map((pid) => {
      const pl = players.get(pid);
      if (!pl) return null;
      const st = g.states.get(pid) || { matched: 0, keys: 0, errors: 0, done: false, finishTime: 0 };
      const acc = st.keys > 0 ? Math.max(0, (st.keys - st.errors) / st.keys) : 1;
      return {
        id: pid,
        name: pl.name,
        done: st.done,
        matched: st.matched,
        total: g.text.length,
        wpm: st.done
          ? Math.round(g.text.length / 5 / Math.max(st.finishTime / 60000, 0.0001))
          : raceWpm(g, st, Date.now()),
        acc: Math.round(acc * 100),
        finishTime: st.finishTime,
      };
    }).filter(Boolean);

    rows.sort((a, b) => {
      if (a.done && b.done) return a.finishTime - b.finishTime;
      if (a.done !== b.done) return a.done ? -1 : 1;
      return b.matched - a.matched;
    });
    rows.forEach((r, i) => { r.rank = i + 1; });

    broadcast(room, {
      t: 'raceEnd',
      mode: 'race',
      timed: Boolean(g.timed),
      reason,
      text: g.text,
      lang: g.lang,
      results: rows,
    });
  } else {
    const rows = room.players.map((pid) => {
      const pl = players.get(pid);
      if (!pl) return null;
      const st = g.states.get(pid);
      if (!st) return null;
      return {
        id: pid,
        name: pl.name,
        score: st.score,
        cracks: st.cracks,
        porthacks: st.porthacks,
        downloads: st.downloads,
        lastScoreAt: st.lastScoreAt,
        faction: room.mode === 'melee' ? factionOf(room, pid) : null,
      };
    }).filter(Boolean);

    rows.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aTime = a.lastScoreAt || Number.MAX_SAFE_INTEGER;
      const bTime = b.lastScoreAt || Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
      if (b.porthacks !== a.porthacks) return b.porthacks - a.porthacks;
      return b.downloads - a.downloads;
    });
    rows.forEach((r, i) => { r.rank = i + 1; });

    const winner = rows[0] || null;
    broadcast(room, {
      t: 'battleEnd',
      mode: 'hack',
      melee: room.mode === 'melee',
      reason,
      winnerId: winner ? winner.id : null,
      results: rows,
    });
  }

  endNetRound(room);
  broadcastLobby();
  sendRoom(room);
  sendRestartState(room);
}

// ---------------------------------------------------------------- http

function handleHttp(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch (_) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  if (url.pathname === '/api/info') {
    const body = JSON.stringify({
      port: currentPort,
      urls: lanURLs(currentPort),
      langs: content.LANGS,
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(body);
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (_) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') res.end();
    else res.end(data);
  });
}

function onUpgradeConnection(conn) {
  onConnection(conn);
}

// ---------------------------------------------------------------- boot

function banner(port) {
  const urls = lanURLs(port);
  const lines = [
    '',
    '  \x1b[36m╔══════════════════════════════════════════════╗\x1b[0m',
    '  \x1b[36m║\x1b[0m   \x1b[1m代码打字王\x1b[0m  局域网代码打字竞速     \x1b[36m║\x1b[0m',
    '  \x1b[36m╚══════════════════════════════════════════════╝\x1b[0m',
    '',
    '  本机访问:  \x1b[4mhttp://localhost:' + port + '\x1b[0m',
  ];
  if (urls.length) {
    lines.push('  局域网访问:');
    for (const u of urls) lines.push('    \x1b[1m' + u + '\x1b[0m');
  } else {
    lines.push('  \x1b[33m未检测到局域网 IPv4 地址\x1b[0m');
  }
  lines.push('', '  玩家在同一 WiFi 下打开上面的地址即可加入。Ctrl+C 停止服务。', '');
  console.log(lines.join('\n'));
}

function startServer(port) {
  currentPort = port;
  const server = http.createServer(handleHttp);
  const wss = attachWS(server);
  wss.on('connection', onUpgradeConnection);

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && port < BASE_PORT + 10) {
      console.log('端口 ' + port + ' 被占用，尝试 ' + (port + 1) + ' ...');
      startServer(port + 1);
    } else {
      console.error('服务启动失败:', err.message);
      process.exit(1);
    }
  });

  server.listen(port, '0.0.0.0', () => {
    banner(port);
  });
}

startServer(BASE_PORT);

process.on('unhandledRejection', (err) => {
  console.error('unhandledRejection:', err);
});

