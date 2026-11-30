'use strict';

(function () {
  /* =========================================================
   * 小工具
   * ========================================================= */

  const $ = (sel, root = document) => root.querySelector(sel);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function storeGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function storeSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {}
  }

  function fmtClock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function fmtSeconds(ms) {
    if (!ms) return '—';
    return (ms / 1000).toFixed(1) + 's';
  }

  function wpmOf(matched, startedPerf) {
    const mins = (performance.now() - startedPerf) / 60000;
    if (mins < 0.02) return 0;
    return Math.max(0, Math.round(matched / 5 / mins));
  }

  function pctOf(a, b) {
    return b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0;
  }

  const DIFF_LABEL = { easy: '简单', medium: '中等', hard: '困难' };
  const MODE_LABEL = {
    race: '无尽竞速',
    timedrace: '限时竞速',
    racebot: '竞速人机',
    battle: '攻防战',
    melee: 'Hacknet 混战',
    bot: '攻防人机',
  };
  const NET_KIND = {
    scan: 'SCAN',
    connect: 'CONNECT',
    disconnect: 'DROP',
    incoming: 'ALERT',
    attack: 'ATTACK',
    expose: 'EXPOSE',
    trace: 'TRACE',
    crack: 'CRACK',
    porthack: 'PORTHACK',
    download: 'DOWNLOAD',
    rm: 'RM',
    deleted: 'DELETED',
  };

  const HACK_COMMANDS = [
    'help',
    'scan',
    'connect',
    'probe',
    'ftpcrack',
    'sshcrack',
    'smtpcrack',
    'httpcrack',
    'tlscrack',
    'smbcrack',
    'sqlcrack',
    'rdpcrack',
    'rediscrack',
    'mongocrack',
    'porthack',
    'ls',
    'download',
    'rm',
    'disconnect',
    'dc',
    'clear',
  ];

  const HACK_HELP_LINES = [
    'help                        显示指令',
    'scan                        扫描一个未知节点',
    'connect <ip>                接入目标节点',
    'probe                       探测端口号/服务',
    '破解必须带端口号: ftpcrack 21  sshcrack 22  smtpcrack 25  httpcrack 80',
    'tlscrack 443  smbcrack 445  sqlcrack 3306',
    'rdpcrack 3389  rediscrack 6379  mongocrack 27017',
    'porthack                    全部端口破解后取得访问权（+25）',
    'ls                          列出目标文件',
    'download <file> | *        下载目标文件（按文件计分）',
    'rm <file> | rm *            删除目标文件（得分；目标扣分并锁定输入）',
    'disconnect | dc             断开目标',
    '内存: scan8 connect5 probe12 crack18 porthack12 ls3 download8 rm12',
    'clear                       清屏',
  ];

  const FS_STATIC = {
    '/home': [
      {
        name: 'readme.txt',
        content:
          '代码打字王 // personal node\n\n' +
          '- TAB completes commands and paths\n' +
          '- logs are stored in /log\n' +
          '- connect to a node to read /remote\n',
      },
      {
        name: 'notes.txt',
        content:
          'trace files are named by source IP\n' +
          'open /log to inspect or delete them\n' +
          'delete a file with the X on its row\n',
      },
    ],
    '/sys': [
      {
        name: 'config.sys',
        content:
          '[boot]\n' +
          'kernel = x-server.sys\n' +
          'hostname = code-typing-king\n' +
          'network = dhcp\n',
      },
      {
        name: 'x-server.sys',
        content:
          '# x-server service map\n' +
          'ssh   22\n' +
          'ftp   21\n' +
          'smtp  25\n' +
          'http  80\n',
      },
    ],
    '/bin': [
      {
        name: 'deploy.sh',
        content:
          '#!/bin/sh\n' +
          'npm run build\n' +
          'rsync -avz ./dist/ node:/var/www/\n',
      },
      {
        name: 'cache.tmp',
        content: 'cached nodes: 0\ncache hits: 0\n',
      },
    ],
  };

  const FS_DIRS = [
    { path: '/home', label: 'home', icon: '~' },
    { path: '/sys', label: 'sys', icon: '#' },
    { path: '/bin', label: 'bin', icon: '>' },
    { path: '/log', label: 'log', icon: '!' },
    { path: '/remote', label: 'remote', icon: '@' },
  ];
  const LANGS_FALLBACK = [
    { id: 'mixed', label: '混合' },
    { id: 'js', label: 'JavaScript' },
    { id: 'python', label: 'Python' },
    { id: 'rust', label: 'Rust' },
    { id: 'cpp', label: 'C++' },
    { id: 'sql', label: 'SQL' },
    { id: 'bash', label: 'Bash' },
    { id: 'hacknet', label: 'Hacknet' },
    { id: 'css', label: 'CSS' },
    { id: 'html', label: 'HTML' },
  ];

  // Hacknet 终端补全逻辑见 /hacknet.js（HacknetTab.tabInsertion）。

  /* =========================================================
   * DOM 引用
   * ========================================================= */

  const els = {
    connPill: $('#connPill'),
    connText: $('#connText'),
    musicBtn: $('#musicBtn'),
    musicPanel: $('#musicPanel'),
    musicClose: $('#musicClose'),
    musicNow: $('#musicNow'),
    musicAudio: $('#musicAudio'),
    musicPick: $('#musicPick'),
    musicPrev: $('#musicPrev'),
    musicNext: $('#musicNext'),
    musicList: $('#musicList'),
    musicFile: $('#musicFile'),
    joinForm: $('#joinForm'),
    nameInput: $('#nameInput'),
    nameCounter: $('#nameCounter'),

    invites: [$('#inviteUrl'), $('#roomInviteUrl')],
    copyButtons: [$('#copyInvite'), $('#copyRoomInvite')],

    lobbyGreeting: $('#lobbyGreeting'),
    roomNameInput: $('#roomNameInput'),
    modePick: $('#modePick'),
    langSelect: $('#langSelect'),
    diffSelect: $('#diffSelect'),
    practiceField: $('#practiceField'),
    practiceToggle: $('#practiceToggle'),
    createBtn: $('#createBtn'),
    timedGate: $('#timedGate'),
    timedCancel: $('#timedCancel'),
    timedConfirm: $('#timedConfirm'),
    meleeGate: $('#meleeGate'),
    meleeCancel: $('#meleeCancel'),
    meleeConfirm: $('#meleeConfirm'),
    meleeConfig: $('#meleeConfig'),
    meleeBotCount: $('#meleeBotCount'),
    meleeFactions: $('#meleeFactions'),
    meleeApply: $('#meleeApply'),
    meleeFactionRow: $('#meleeFactionRow'),
    meleeFactionPick: $('#meleeFactionPick'),
    meleeAlarm: $('#meleeAlarm'),
    meleeAlarmText: $('#meleeAlarmText'),
    roomList: $('#roomList'),
    roomCount: $('#roomCount'),

    leaveRoomBtn: $('#leaveRoomBtn'),
    roomTitle: $('#roomTitle'),
    roomModeBadge: $('#roomModeBadge'),
    roomMeta: $('#roomMeta'),
    playerCount: $('#playerCount'),
    playerList: $('#playerList'),
    startBtn: $('#startBtn'),
    startHint: $('#startHint'),
    roomSettings: $('#roomSettings'),
    roomTips: $('#roomTips'),

    raceBadge: $('#raceBadge'),
    endlessRest: $('#endlessRest'),
    restRound: $('#restRound'),
    restWinner: $('#restWinner'),
    restSub: $('#restSub'),
    restCount: $('#restCount'),
    raceTimer: $('#raceTimer'),
    typingAid: $('#typingAid'),
    aidTrigger: $('#aidTrigger'),
    aidClose: $('#aidClose'),
    aidChar: $('#aidChar'),
    aidShift: $('#aidShift'),
    aidTitle: $('#aidTitle'),
    aidFinger: $('#aidFinger'),
    aidKeyboard: $('#aidKeyboard'),
    liveWpm: $('#liveWpm'),
    raceTrack: $('#raceTrack'),
    raceCode: $('#raceCode'),
    raceCodePanel: $('#raceCodePanel'),
    raceLangLabel: $('#raceLangLabel'),
    raceProgressLabel: $('#raceProgressLabel'),
    raceNetBtn: $('#raceNetBtn'),
    raceNetIp: $('#raceNetIp'),

    battleNetIp: null,
    battleNetTarget: null,
    battleNetTimer: null,
    battleNetBtn: null,

    netOverlay: $('#netOverlay'),
    netSheetIp: $('#netSheetIp'),
    netClose: $('#netClose'),
    netTimerCard: $('#netTimerCard'),
    netSheetTimer: $('#netSheetTimer'),
    netScanBtn: $('#netScanBtn'),
    netScanInfo: $('#netScanInfo'),
    netKnown: $('#netKnown'),
    netConnectForm: $('#netConnectForm'),
    netIpInput: $('#netIpInput'),
    netTargetBox: $('#netTargetBox'),
    netTargetTab: $('#netTargetTab'),
    netClearLog: $('#netClearLog'),
    netLogs: $('#netLogs'),

    battleTimer: $('#battleTimer'),
    battleBadge: $('#battleBadge'),
    hackScore: $('#hackScore'),
    hackBoard: $('#hackBoard'),
    hackIp: $('#hackIp'),
    hackTarget: $('#hackTarget'),
    hackPorts: $('#hackPorts'),
    hackAccess: $('#hackAccess'),
    hackMem: $('#hackMem'),
    hackQueue: $('#hackQueue'),
    hackOutput: $('#hackOutput'),
    hackForm: $('#hackForm'),
    hackInput: $('#hackInput'),
    hackBusy: $('#hackBusy'),
    hackBusyText: $('#hackBusyText'),
    hackBusyBar: $('#hackBusyBar'),
    hackLocked: $('#hackLocked'),
    hackLockedText: $('#hackLockedText'),
    hackFileCount: $('#hackFileCount'),
    hackFilesList: $('#hackFilesList'),
    hackOwnFiles: $('#hackOwnFiles'),
    hackLogCount: $('#hackLogCount'),
    hackLogFiles: $('#hackLogFiles'),
    hackLogPreview: $('#hackLogPreview'),

    filesBtn: $('#filesBtn'),    fsOverlay: $('#fsOverlay'),
    fsClose: $('#fsClose'),
    fsPath: $('#fsPath'),
    fsDirs: $('#fsDirs'),
    fsCount: $('#fsCount'),
    fsList: $('#fsList'),
    fsFileName: $('#fsFileName'),
    fsContent: $('#fsContent'),
    fsDelete: $('#fsDelete'),

    trophy: $('#trophy'),
    winnerName: $('#winnerName'),
    resultsSub: $('#resultsSub'),
    resultsHead: $('#resultsHead'),
    resultsBody: $('#resultsBody'),
    hintModePick: $('#hintModePick'),
    hintModeDesc: $('#hintModeDesc'),
    againBtn: $('#againBtn'),
    resultsLeaveBtn: $('#resultsLeaveBtn'),
    resultsHint: $('#resultsHint'),

    countdown: $('#countdown'),
    countdownNum: $('#countdownNum'),
    connOverlay: $('#connOverlay'),
    typingSink: $('#typingSink'),
    mobileSlot: $('#mobileTypingSlot'),
    mobileInput: $('#mobileTypeInput'),
    mobileTabBtn: $('#mobileTabBtn'),
    hackTabBtn: $('#hackTabBtn'),
    hackPrevBtn: $('#hackPrevBtn'),
    hackNextBtn: $('#hackNextBtn'),
    toasts: $('#toasts'),
  };

  /* =========================================================
   * 状态
   * ========================================================= */

  const MOBILE_UI = (() => {
    try {
      return window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
    } catch (_) {
      return false;
    }
  })();

  const S = {
    me: null,
    rooms: [],
    room: null,
    game: null,
    view: 'landing',
    netInfo: null,
    langs: LANGS_FALLBACK,
    helloName: null,
    offset: 0,
    playing: false,
    rest: null,
    createMode: 'race',
    timedAck: false,
    pendingMode: null,
    race: null,
    battle: null,
    hack: {
      score: 0,
      board: [],
      targetId: null,
      targetName: null,
      targetIp: null,
      probed: false,
      ports: [],
      cracked: [],
      access: false,
      files: [],
      ownFiles: [],
      blockedUntil: 0,
      memMax: 0,
      memUsed: 0,
      queue: [],
      known: [],
      busyUntil: 0,
      busyCommand: null,
      busyStartedAt: 0,
      lines: [],
      history: [],
      historyIndex: -1,
      historyDraft: '',
      logSelected: null,
    },
    results: null,
    hintMode: storeGet('cr_hint_mode', 'smart') === 'instant' ? 'instant' : 'smart',
    meleeAck: false,
    restart: null,
    restartTapAt: 0,
    restartTapKey: '',
    music: { tracks: [], index: -1 },
    fs: { open: false, cwd: '/home', selected: null, deleted: new Set(), logBusyUntil: 0 },
    net: {
      ip: null,
      targetId: null,
      targetName: null,
      targetIp: null,
      deadline: 0,
      scanAt: 0,
      known: [],
      logs: [],
      targetLogs: null,
      mode: null,
    },
    netOpen: false,
    netScope: 'own',
    countdownTimer: null,
    welcomed: false,
  };

  const serverNow = () => Date.now() + S.offset;

  /**
   * 服务器地址：
   *  - 正常由服务器提供时用 location.origin
   *  - 单文件版（file://）默认连本机 3000
   *  - 也支持 ?server=http://192.168.x.x:3000 覆盖
   */
  const SERVER_BASE = (() => {
    try {
      const q = new URLSearchParams(location.search).get('server');
      if (q) return String(q).replace(/\/+$/, '');
    } catch (_) {}
    if (window.CR_SERVER_BASE) return String(window.CR_SERVER_BASE).replace(/\/+$/, '');
    if (location.protocol === 'file:') return 'http://127.0.0.1:3000';
    return location.origin;
  })();

  function wsEndpoint() {
    try {
      const u = new URL(SERVER_BASE);
      return (u.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + u.host + '/ws';
    } catch (_) {
      return 'ws://127.0.0.1:3000/ws';
    }
  }

  function langLabel(id) {
    const found = S.langs.find((l) => l.id === id);
    return found ? found.label : id || 'code';
  }

  /* =========================================================
   * 网络
   * ========================================================= */

  let ws = null;
  let reconnectTimer = null;
  let reconnectDelay = 800;
  let hadConnection = false;

  function connect() {
    clearTimeout(reconnectTimer);
    setConn('connecting');
    let socket;
    try {
      socket = new WebSocket(wsEndpoint());
    } catch (_) {
      scheduleReconnect();
      return;
    }
    ws = socket;

    socket.addEventListener('open', () => {
      hadConnection = true;
      reconnectDelay = 800;
      setConn('online');
      if (S.helloName) send({ t: 'hello', name: S.helloName });
    });

    socket.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (_) {
        return;
      }
      try {
        onMessage(msg);
      } catch (err) {
        console.error('handle message failed', err);
      }
    });

    socket.addEventListener('close', () => {
      if (ws !== socket) return;
      setConn('offline');
      S.playing = false;
      if (S.view === 'race' || S.view === 'battle') {
        els.connOverlay.classList.remove('hidden');
      }
      if (hadConnection) toast('与主机断开连接，正在重连…', 'error');
      scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      /* close 会跟着触发 */
    });
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      reconnectDelay = Math.min(8000, reconnectDelay * 1.5);
      connect();
    }, reconnectDelay);
  }

  function send(obj) {
    if (ws && ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(obj));
      } catch (_) {}
    }
  }

  function setConn(state) {
    els.connPill.classList.toggle('online', state === 'online');
    els.connPill.classList.toggle('offline', state === 'offline');
    els.connText.textContent =
      state === 'online' ? '已连接' : state === 'offline' ? '已断开' : '连接中';
  }

  /* =========================================================
   * 消息分发
   * ========================================================= */

  function onMessage(msg) {
    switch (msg.t) {
      case 'welcome':
        onWelcome(msg);
        break;
      case 'lobby': {
        S.rooms = msg.rooms || [];
        S.room = null;
        S.game = null;
        if (S.view !== 'landing' && S.view !== 'lobby') {
          S.race = null;
          S.battle = null;
          S.playing = false;
          els.countdown.classList.add('hidden');
          els.connOverlay.classList.add('hidden');
          showView('lobby');
        }
        renderRooms();
        break;
      }
      case 'room':
        onRoom(msg.room);
        break;
      case 'gameStart':
        onGameStart(msg);
        break;
      case 'go':
        onGo();
        break;
      case 'raceUpdate':
        onRaceUpdate(msg);
        break;
      case 'raceEnd':
        onRaceEnd(msg);
        break;
      case 'endlessRest':
        onEndlessRest(msg);
        break;
      case 'restartState':
        onRestartState(msg);
        break;
      case 'meleeAlarm':
        onMeleeAlarm(msg);
        break;
      case 'battleEnd':
        onBattleEnd(msg);
        break;
      case 'hackStart':
        onHackStart(msg);
        break;
      case 'hackQueue':
        onHackQueue(msg);
        break;
      case 'hackResult':
        onHackResult(msg);
        break;
      case 'hackState':
        onHackState(msg);
        break;
      case 'netState':
        onNetState(msg);
        break;
      case 'notice':
        toast(msg.text, msg.level || 'info');
        break;
      case 'error':
        toast(msg.text, 'error');
        break;
      default:
        break;
    }
  }

  function onWelcome(msg) {
    const wasInGameView = S.view === 'race' || S.view === 'battle';
    const reconnected = S.welcomed;
    S.welcomed = true;
    S.me = msg.you;
    S.rooms = msg.rooms || [];
    S.netInfo = msg.net || S.netInfo;
    els.connOverlay.classList.add('hidden');
    resetToLobby();
    renderRooms();
    if (reconnected && wasInGameView) {
      toast('已重新连接，对局已结束', 'join');
    }
  }

  function resetToLobby() {
    clearInterval(S.countdownTimer);
    closeNet();
    S.room = null;
    S.game = null;
    S.playing = false;
    S.race = null;
    S.battle = null;
    S.results = null;
    S.net = {
      ip: null,
      targetId: null,
      targetName: null,
      targetIp: null,
      deadline: 0,
      scanAt: 0,
      known: [],
      logs: [],
      targetLogs: null,
      mode: null,
    };
    S.netScope = 'own';
    els.countdown.classList.add('hidden');
    els.connOverlay.classList.add('hidden');
    showView('lobby');
    updateInvite();
    updateGreeting();
  }

  function onRoom(room) {
    const wasInRoom = Boolean(S.room);
    S.room = room;
    if (room.youIp) S.net.ip = room.youIp;

    if (S.view === 'lobby') {
      showView('room');
      renderRoom();
      return;
    }
    if (S.view === 'results' && room.status === 'idle') {
      S.results = null;
      S.game = null;
      showView('room');
      renderRoom();
      return;
    }
    if (S.view === 'room') {
      renderRoom();
    }
    if (S.view === 'results') {
      refreshResultsControls();
    }
    if (S.view === 'race' && S.race) {
      syncRaceTrack(room.players);
    }
    if (room.status === 'idle') {
      S.game = null;
      S.playing = false;
    }
    if (!wasInRoom && room.status === 'idle') {
      // 从大厅加入
    }
  }

  function onGameStart(msg) {
    S.game = msg;
    S.offset = (msg.serverNow || Date.now()) - Date.now();
    S.playing = false;
    S.results = null;
    S.rest = null;
    S.restart = null;
    els.endlessRest.classList.add('hidden');
    closeNet();
    S.netScope = 'own';
    S.net.mode = msg.mode;
    S.net.targetId = null;
    S.net.targetName = null;
    S.net.targetIp = null;
    S.net.targetLogs = null;
    S.net.deadline = 0;
    if (S.room && S.room.youIp) S.net.ip = S.room.youIp;

    if (msg.mode === 'race') {
      setupRace(msg);
      showView('race');
    } else if (msg.mode === 'hack') {
      setupHack(msg);
      showView('battle');
    } else {
      setupHack(msg);
      showView('battle');
    }
    renderNetHud();
    startCountdown();
  }

  function onGo() {
    if (S.playing) return;
    S.playing = true;
    clearInterval(S.countdownTimer);
    if (S.race) {
      S.race.active = true;
      S.race.startedAt = performance.now();
      S.race.lastInputAt = Date.now();
      S.race.wrongStreak = 0;
      S.race.wrongTotal = 0;
      S.race.hintSuppressedUntil = 0;
      hideTypingAid();
    }
    if (S.view === 'battle') {
      els.hackInput.disabled = false;
      focusHackInput();
    }
    els.countdownNum.textContent = 'GO!';
    els.countdownNum.classList.add('go');
    setTimeout(() => els.countdown.classList.add('hidden'), 550);
  }

  /* =========================================================
   * 倒计时 / 计时器
   * ========================================================= */

  function startCountdown() {
    clearInterval(S.countdownTimer);
    els.countdown.classList.remove('hidden');
    els.countdownNum.classList.remove('go');
    els.countdownNum.textContent = '3';

    const tick = () => {
      if (!S.game) {
        clearInterval(S.countdownTimer);
        return;
      }
      const left = S.game.startsAt - serverNow();
      if (left > 0) {
        const n = String(Math.ceil(left / 1000));
        if (els.countdownNum.textContent !== n) {
          els.countdownNum.textContent = n;
          els.countdownNum.classList.remove('go');
        }
      } else if (!S.playing) {
        if (left < -900) onGo(); // 兜底：go 消息丢失
        else {
          els.countdownNum.textContent = 'GO!';
          els.countdownNum.classList.add('go');
        }
      }
    };

    tick();
    S.countdownTimer = setInterval(tick, 100);
  }

  function tick() {
    if (!S.game) return;
    updateNetTimers();
    if (S.netOpen) updateNetCooldowns();
    if (S.rest) {
      const restLeft = Math.max(0, S.rest.until - serverNow());
      els.restCount.textContent = String(Math.ceil(restLeft / 1000));
    }
    if (!S.playing) return;
    if (S.view === 'race') updateTypingAid(Date.now());
    const now = serverNow();
    const left = Math.max(0, S.game.endsAt - now);

    if (S.view === 'race') {
      if (S.race && S.race.timed) {
        els.raceTimer.textContent = fmtClock(left);
        els.raceTimer.classList.toggle('urgent', left <= 15000);
      } else {
        els.raceTimer.textContent = '∞';
        els.raceTimer.classList.remove('urgent');
      }
      if (S.race && S.race.active && !S.race.finished) {
        const wpm = wpmOf(S.race.matched, S.race.startedAt);
        els.liveWpm.textContent = String(wpm);
        if (S.me && S.race.cards) {
          const card = S.race.cards.get(S.me.id);
          if (card) card.wpm.textContent = wpm + ' WPM';
        }
      }
    } else if (S.view === 'battle') {
      els.battleTimer.textContent = fmtClock(left);
      els.battleTimer.classList.toggle('urgent', left <= 15000);
      updateHackBusy();
      updateHackLock();
    }
  }

  setInterval(tick, 120);

  /* =========================================================
   * 视图切换
   * ========================================================= */

  function showView(name) {
    if (S.fs.open) closeFs();
    if (name !== 'race') {
      hideEndlessRest();
      hideTypingAid();
    }
    if (name !== 'battle') els.meleeAlarm.classList.add('hidden');
    S.view = name;
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === 'view-' + name);
    });
    if (name !== 'race' && name !== 'battle') closeNet();
    window.scrollTo(0, 0);
    if (name === 'race') {
      renderNetHud();
      focusSink();
    } else if (name === 'battle') {
      renderNetHud();
      if (S.playing) focusHackInput();
    }
  }

  function focusSink() {
    try {
      if (MOBILE_UI && els.mobileInput) {
        els.mobileInput.focus({ preventScroll: true });
      } else {
        els.typingSink.focus({ preventScroll: true });
      }
    } catch (_) {
      if (MOBILE_UI && els.mobileInput) els.mobileInput.focus();
      else els.typingSink.focus();
    }
  }

  /* =========================================================
   * 大厅 / 房间
   * ========================================================= */

  function updateGreeting() {
    if (!S.me) return;
    els.lobbyGreeting.textContent =
      '你好，' + S.me.name + ' · 选个房间加入，或者自己开一局';
  }

  function renderRooms() {
    els.roomCount.textContent = S.rooms.length + ' 个房间';
    if (!S.rooms.length) {
      els.roomList.replaceChildren(
        (() => {
          const box = el('div', 'empty');
          box.append(el('b', null, '还没有房间'), el('span', null, '在左侧创建一个，然后把邀请地址发给朋友'));
          return box;
        })()
      );
      return;
    }

    const frag = document.createDocumentFragment();
    for (const r of S.rooms) {
      const card = el('article', 'room-card' + (r.status !== 'idle' ? ' playing' : ''));
      const top = el('div', 'room-card-top');
      top.append(
        el('span', 'badge ' + r.mode, MODE_LABEL[r.mode] || r.mode),
        el(
          'span',
          'room-card-count',
          r.bot ? '1 人 + AI' : r.melee ? r.count + ' 人 + ' + r.botCount + ' AI' : r.practice ? r.count + ' 人 + AI 陪练' : r.count + '/8'
        )
      );
      card.append(top);
      card.append(el('h4', null, r.name));
      card.append(
        el(
          'p',
          'room-card-meta',
          r.langLabel + ' · ' + (DIFF_LABEL[r.diff] || r.diff) + ' · ' + r.hostName + ' 开的房'
        )
      );

      const avatars = el('div', 'room-avatars');
      avatars.append(
        el(
          'span',
          'avatar-chip',
          r.bot ? '机器人 大肥鱼' : r.melee ? 'Hacknet 混战' : r.practice ? 'AI 陪练 大肥鱼' : r.status === 'idle' ? '等待加入' : '游戏进行中'
        )
      );
      card.append(avatars);

      const joinable = r.status === 'idle' && !r.bot;
      const btn = el(
        'button',
        'btn small join-btn',
        r.bot ? 'AI 对战' : r.status === 'idle' ? '加入房间' : '游戏中'
      );
      btn.type = 'button';
      btn.disabled = !joinable;
      btn.addEventListener('click', () => {
        send({ t: 'joinRoom', roomId: r.id });
      });
      card.append(btn);
      frag.append(card);
    }
    els.roomList.replaceChildren(frag);
  }

  function renderMeleeConfig(room, isHost) {
    const melee = room.mode === 'melee';
    els.meleeConfig.classList.toggle('hidden', !melee);
    if (!melee) return;
    els.meleeBotCount.value = String(room.melee.botCount);
    els.meleeFactions.value = String(room.melee.factions);
    const editable = isHost && room.status === 'idle';
    els.meleeBotCount.disabled = !editable;
    els.meleeFactions.disabled = !editable;
    els.meleeApply.disabled = !editable;
    els.meleeFactionRow.classList.toggle('hidden', !room.melee.factions);
    els.meleeFactionPick.replaceChildren();
    if (room.melee.factions) {
      const me = S.me && room.players.find((p) => p.id === S.me.id);
      for (let n = 1; n <= room.melee.factions; n++) {
        const b = el('button', me && me.faction === n ? 'active' : '', '阵营 ' + n);
        b.type = 'button';
        b.addEventListener('click', () => send({ t: 'setFaction', faction: n }));
        els.meleeFactionPick.append(b);
      }
    }
  }

  function renderRoom() {
    const room = S.room;
    if (!room) return;
    const meId = S.me ? S.me.id : null;
    const isHost = meId && room.hostId === meId;

    els.roomTitle.textContent = room.name;
    els.roomModeBadge.textContent = MODE_LABEL[room.mode] || room.mode;
    els.roomModeBadge.className = 'badge ' + room.mode;
    const humans = room.players.filter((p) => !p.bot);
    const botCount = room.players.filter((p) => p.bot).length;
    els.roomMeta.textContent =
      room.langLabel + ' · ' + (DIFF_LABEL[room.diff] || room.diff) + ' · ' +
      humans.length + ' 人' + (room.mode === 'melee' ? ' + ' + botCount + ' AI' : '');
    els.playerCount.textContent = room.mode === 'melee'
      ? humans.length + '/' + room.maxPlayers + ' 人'
      : room.players.length + '/' + room.maxPlayers;

    renderPlayerList(room.players, room);
    renderMeleeConfig(room, isHost);

    const settings = [
      ['模式', MODE_LABEL[room.mode] || room.mode],
      ['语言', room.langLabel],
      ['难度', DIFF_LABEL[room.diff] || room.diff],
      ['人数', room.mode === 'melee' ? humans.length + ' 人 + ' + botCount + ' AI' : room.players.length + ' / ' + room.maxPlayers],
      ['你的 IP', room.youIp || '—'],
      ['房主', room.players.find((p) => p.host) ? room.players.find((p) => p.host).name : '—'],
    ];
    if (room.practice) settings.push(['陪练', 'AI 大肥鱼（不计胜负）']);
    if (room.melee) settings.push(['AI', String(room.melee.botCount)], ['阵营', room.melee.factions ? room.melee.factions + ' 阵营' : '不组阵营']);
    const frag = document.createDocumentFragment();
    for (const [k, v] of settings) {
      const row = el('div');
      row.append(el('dt', null, k), el('dd', null, v));
      frag.append(row);
    }
    els.roomSettings.replaceChildren(frag);

    els.roomTips.textContent =
      room.practice
        ? '无尽模式 + AI 陪练：大肥鱼 在旁边同步敲同一份代码，不参与胜负；每轮结束 5 秒后自动下一轮。'
        : room.mode === 'melee'
          ? 'Hacknet 混战（测试）：AI 会删除日志和你的数据；玩家复活时间减半；惩罚期间 IP 追踪持续报警最近断开的人机。阵营与 AI 数量需在开始前设置。'
          : room.mode === 'race'
            ? '无尽竞速：没有总时长限制，先完整打完同一段代码的人获胜。适合练习与日常对局。'
            : room.mode === 'timedrace'
              ? '限时竞速：3 分钟倒计时，仅建议资深玩家和熟练盲打的人尝试；普通玩家建议无尽模式。'
              : room.mode === 'racebot'
                ? '竞速人机：3 分钟限时，1v1 对战 大肥鱼；AI 会随机停顿、打错再修正，先打完者获胜。'
                : room.mode === 'bot'
                  ? '攻防人机：1v1 Hacknet 渗透。输入 help 查看指令，扫描、破解端口、porthack、下载文件抢分。'
                  : '没有血条：scan 找节点 → probe 看端口 → 破解 → porthack → download 抢分；3 分钟结束按积分排名。';

    els.startBtn.classList.toggle('hidden', !isHost);
    if (isHost) {
      const humans = room.players.filter((p) => !p.bot).length;
      const need = room.mode === 'melee' ? 1 : room.mode === 'battle' || room.mode === 'bot' || room.mode === 'racebot' ? 2 : 1;
      const enough = room.mode === 'melee' ? humans >= 1 : room.players.length >= need;
      els.startBtn.disabled = !enough || room.status !== 'idle';
      els.startBtn.textContent = room.status === 'idle' ? '开始游戏' : '游戏进行中…';
      els.startHint.textContent =
        room.mode === 'melee'
          ? '混战已就绪：' + humans + ' 人 + ' + room.melee.botCount + ' AI'
          : room.mode === 'bot' || room.mode === 'racebot'
            ? '人机对战已就绪，点击开始'
            : !enough
              ? '攻防战至少需要 2 名玩家，等朋友进来'
              : '你是房主，人齐了就开';
    } else {
      els.startHint.textContent = '等待房主开始游戏';
    }
  }

  function renderPlayerList(players, room) {
    const frag = document.createDocumentFragment();
    for (const p of players) {
      const li = el('li', 'player-item' + (S.me && p.id === S.me.id ? ' me' : ''));
      const av = el('div', 'player-avatar', (p.name || '?').slice(0, 1).toUpperCase());
      const info = el('div');
      const nameRow = el('div', 'p-name', p.name);
      if (p.host) nameRow.append(el('span', 'p-tag host', '房主'));
      if (p.bot) nameRow.append(el('span', 'p-tag bot', 'AI'));
      if (room.mode === 'melee' && p.faction) {
        nameRow.append(el('span', 'p-tag faction', p.faction === 'AI' ? 'AI 阵营' : '阵营 ' + p.faction));
      }
      if (S.me && p.id === S.me.id) nameRow.append(el('span', 'p-tag', '你'));
      info.append(nameRow);
      info.append(el('div', 'p-tag', p.bot ? '机器人对手' : p.id === room.hostId ? '房主位' : '已就位'));
      li.append(av, info);
      frag.append(li);
    }
    els.playerList.replaceChildren(frag);
  }

  function updateInvite() {
    const url = (S.netInfo && S.netInfo.urls && S.netInfo.urls[0]) || SERVER_BASE;
    for (const node of els.invites) {
      if (node) node.textContent = url;
    }
  }

  async function copyInvite() {
    const url = (S.netInfo && S.netInfo.urls && S.netInfo.urls[0]) || SERVER_BASE;
    try {
      await navigator.clipboard.writeText(url);
      toast('邀请地址已复制', 'join');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.left = '-999px';
      document.body.append(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast('邀请地址已复制', 'join');
      } catch (__) {
        toast('复制失败，请手动选择地址', 'error');
      }
      ta.remove();
    }
  }

  function buildLangOptions() {
    const current = els.langSelect.value;
    const frag = document.createDocumentFragment();
    for (const l of S.langs) {
      const opt = el('option', null, l.label);
      opt.value = l.id;
      frag.append(opt);
    }
    els.langSelect.replaceChildren(frag);
    if (current) els.langSelect.value = current;
    if (!els.langSelect.value) els.langSelect.value = 'mixed';
  }

  /* =========================================================
   * 竞速
   * ========================================================= */

  function setupRace(msg) {
    const isHacknet = msg.lang === 'hacknet';
    const roomMode = S.room ? S.room.mode : 'race';
    const raceBot = roomMode === 'racebot';
    els.raceBadge.textContent =
      roomMode === 'racebot' ? '竞速人机' : roomMode === 'timedrace' ? '限时竞速' : '无尽竞速';
    els.raceBadge.className =
      'badge ' + (roomMode === 'racebot' ? 'racebot' : roomMode === 'timedrace' ? 'timedrace' : 'race');
    S.race = {
      timed: Boolean(msg.timed),
      text: msg.text,
      typed: '',
      keys: 0,
      errors: 0,
      matched: 0,
      active: false,
      finished: false,
      startedAt: 0,
      tabComplete: isHacknet,
      cards: new Map(),
      sendTimer: null,
      lastInputAt: 0,
      wrongStreak: 0,
      wrongTotal: 0,
      hintOpen: false,
      hintSuppressedUntil: 0,
    };
    hideTypingAid();
    if (els.mobileInput) {
      els.mobileInput.value = '';
      els.mobileInput.disabled = false;
    }

    els.raceLangLabel.textContent = (msg.langLabel || 'code') + ' / ' + (DIFF_LABEL[msg.diff] || '');
    if (els.mobileTabBtn) els.mobileTabBtn.classList.toggle('hidden', !isHacknet);
    els.raceTimer.textContent = msg.timed ? fmtClock(msg.duration) : '∞';
    els.raceTimer.classList.remove('urgent');
    els.liveWpm.textContent = '0';
    els.raceProgressLabel.textContent = '0 / ' + msg.text.length;
    els.raceCodePanel.classList.toggle('hacknet', isHacknet);

    buildRaceTrack(msg.players);
    renderRaceCode();
  }

  function buildRaceTrack(players) {
    S.race.cards = new Map();
    const frag = document.createDocumentFragment();
    for (const p of players) {
      const card = el('div', 'racer' + (S.me && p.id === S.me.id ? ' me' : ''));
      const top = el('div', 'top');
      const nm = el('span', 'nm', p.name);
      if (S.me && p.id === S.me.id) nm.append(el('small', null, '你'));
      else if (p.bot) nm.append(el('small', null, 'AI'));
      const wpm = el('span', 'wpm', '0 WPM');
      top.append(nm, wpm);

      const bar = el('div', 'bar');
      const fill = el('i');
      bar.append(fill);

      const pct = el('div', 'pct', '0%');
      card.append(top, bar, pct);
      frag.append(card);
      S.race.cards.set(p.id, { el: card, wpm, fill, pct, total: S.race.text.length });
    }
    els.raceTrack.replaceChildren(frag);
  }

  function updateRacer(id, matched, total, wpm, done) {
    if (!S.race) return;
    const card = S.race.cards.get(id);
    if (!card) return;
    const pct = pctOf(matched, total);
    card.fill.style.width = pct + '%';
    card.wpm.textContent = wpm + ' WPM';
    card.pct.textContent = done ? '完成！' : pct + '%';
    card.el.classList.toggle('done', Boolean(done));
  }

  function onRaceUpdate(msg) {
    if (!S.race) return;
    for (const p of msg.players || []) {
      if (S.me && p.id === S.me.id) continue; // 自己本地实时
      updateRacer(p.id, p.matched, S.race.text.length, p.wpm, p.done);
    }
  }

  function syncRaceTrack(list) {
    if (!S.race) return;
    const ids = new Set(list.map((p) => p.id));
    for (const [id, card] of S.race.cards) {
      if (!ids.has(id)) {
        card.el.remove();
        S.race.cards.delete(id);
      }
    }
  }

  function renderRaceCode() {
    const r = S.race;
    if (!r) return;
    const total = r.text.length;
    let matched = 0;
    while (matched < r.typed.length && r.typed[matched] === r.text[matched]) matched++;
    r.matched = matched;

    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const isNl = r.text[i] === '\n';
      const nl = isNl ? ' nl' : '';
      const span = el('span', 'ch' + nl, isNl ? '↵\n' : r.text[i]);
      if (i < matched) {
        span.className = 'ch done' + nl;
      } else if (i < r.typed.length) {
        span.className = 'ch err' + nl;
      } else if (i === r.typed.length && r.active && !r.finished) {
        span.className = 'ch cur' + nl;
      } else if (isNl) {
        span.className = 'ch nl';
      }
      frag.append(span);
    }
    els.raceCode.replaceChildren(frag);
    els.raceProgressLabel.textContent = matched + ' / ' + total;

    if (S.me) {
      updateRacer(S.me.id, matched, total, wpmOf(matched, r.startedAt), false);
    }
    scrollCaretIntoView(els.raceCode);
  }

  /* ---------------------------------------------------------- typing aid */

  const AID_ROWS = [
    { cls: '', keys: ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='] },
    { cls: 'aid-krow-r1', keys: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'] },
    { cls: 'aid-krow-r2', keys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"] },
    { cls: 'aid-krow-r3', keys: ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'] },
  ];

  const AID_SHIFT_MAP = {
    '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5',
    '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=',
    '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/',
  };

  const AID_FINGER_GROUPS = [
    ['left', '小指', '`1qaz'],
    ['left', '无名指', '2wsx'],
    ['left', '中指', '3edc'],
    ['left', '食指', '45rtfgvb'],
    ['right', '食指', '67yuhjnm'],
    ['right', '中指', '8ik,'],
    ['right', '无名指', '9ol.'],
    ['right', '小指', "0p;/-=[]\\'"],
  ];

  let aidKeyboardReady = false;

  function aidFinger(base) {
    for (const [hand, finger, keys] of AID_FINGER_GROUPS) {
      if (keys.includes(base)) {
        return { hand: hand === 'left' ? '左手' : '右手', finger, side: hand };
      }
    }
    return { hand: '右手', finger: '小指', side: 'right' };
  }

  function aidKeyInfo(ch) {
    if (ch === '\n') {
      return {
        char: '↵',
        base: 'enter',
        needShift: false,
        title: 'Enter / 回车键',
        finger: '右手小指按 Enter 换行',
        shiftKey: '',
      };
    }
    if (ch === ' ') {
      return {
        char: '␣',
        base: 'space',
        needShift: false,
        title: 'Space / 空格键',
        finger: '大拇指按空格',
        shiftKey: '',
      };
    }

    let base = ch;
    let needShift = false;
    if (/[A-Z]/.test(ch)) {
      base = ch.toLowerCase();
      needShift = true;
    } else if (AID_SHIFT_MAP[ch]) {
      base = AID_SHIFT_MAP[ch];
      needShift = true;
    }

    const f = aidFinger(base);
    let shiftKey = '';
    let shiftText = '';
    if (needShift) {
      const opposite = f.side === 'left' ? 'right' : 'left';
      shiftKey = 'shift-' + opposite;
      shiftText =
        opposite === 'right'
          ? '右手小指按住右 Shift'
          : '左手小指按住左 Shift';
    }

    const keyLabel = base === ' ' ? 'Space' : base.toUpperCase();
    const title = needShift
      ? ch === base.toUpperCase()
        ? `按住 Shift，再按 ${keyLabel}`
        : `Shift + ${keyLabel} → ${ch}`
      : `按 ${keyLabel}`;
    const finger = needShift
      ? `${f.hand}${f.finger}按 ${keyLabel}；${shiftText}`
      : `${f.hand}${f.finger}按 ${keyLabel}`;

    return {
      char: ch,
      base,
      needShift,
      title,
      finger,
      shiftKey,
      keyLabel,
    };
  }

  // 供自动化测试读取纯映射；不参与游戏判定。
  window.CR_AID_KEY = aidKeyInfo;

  function buildAidKeyboard() {
    if (aidKeyboardReady) return;    aidKeyboardReady = true;
    const frag = document.createDocumentFragment();
    for (const row of AID_ROWS) {
      const rowEl = el('div', 'aid-krow ' + row.cls);
      for (const key of row.keys) {
        const k = el('span', 'aid-key', key);
        k.dataset.key = key;
        rowEl.append(k);
      }
      frag.append(rowEl);
    }
    const extra = el('div', 'aid-krow aid-krow-extra');
    const sl = el('span', 'aid-key shift', 'Shift');
    sl.dataset.key = 'shift-left';
    const sp = el('span', 'aid-key space', 'Space');
    sp.dataset.key = 'space';
    const en = el('span', 'aid-key enter', 'Enter');
    en.dataset.key = 'enter';
    const sr = el('span', 'aid-key shift', 'Shift');
    sr.dataset.key = 'shift-right';
    extra.append(sl, sp, en, sr);
    frag.append(extra);
    els.aidKeyboard.replaceChildren(frag);
  }

  function raceTargetIndex(r) {
    let i = 0;
    while (i < r.typed.length && r.typed[i] === r.text[i]) i++;
    return i;
  }

  function aidDisplay(ch) {
    if (ch === '\n') return 'Enter';
    if (ch === ' ') return 'Space';
    return ch;
  }

  function showTypingAid(reason, opts = {}) {
    const r = S.race;
    if (!r || r.finished || !r.active) return;
    if (Date.now() < (r.hintSuppressedUntil || 0)) return;
    const index = raceTargetIndex(r);
    const expected = opts.expected !== undefined ? opts.expected : r.text[index];
    if (expected === undefined) return;
    const wrong = opts.wrongChar;
    const info = aidKeyInfo(expected);
    const wrongInfo = wrong === undefined ? null : aidKeyInfo(wrong);
    buildAidKeyboard();

    els.aidTrigger.textContent = reason;
    els.aidChar.textContent = info.char;
    els.aidShift.textContent = info.needShift ? '需要 Shift' : '无需 Shift';
    els.aidShift.className = 'aid-shift ' + (info.needShift ? 'need' : 'free');
    els.aidTitle.textContent = wrongInfo
      ? `你按了 ${aidDisplay(wrong)}，应输入 ${aidDisplay(expected)} · ${info.title}`
      : info.title;
    els.aidFinger.textContent = info.finger;

    for (const key of els.aidKeyboard.querySelectorAll('.aid-key')) {
      key.classList.remove('target', 'shift-target', 'wrong');
    }
    for (const key of els.aidKeyboard.querySelectorAll('.aid-key')) {
      if (key.dataset.key === info.base) key.classList.add('target');
    }
    if (info.shiftKey) {
      for (const key of els.aidKeyboard.querySelectorAll('.aid-key')) {
        if (key.dataset.key === info.shiftKey) key.classList.add('shift-target');
      }
    }
    if (wrongInfo) {
      for (const key of els.aidKeyboard.querySelectorAll('.aid-key')) {
        if (key.dataset.key === wrongInfo.base) key.classList.add('wrong');
      }
    }

    r.hintOpen = true;
    els.typingAid.classList.remove('hidden');
  }

  function showWrongKeyAid(wrong, expected) {
    showTypingAid('即时纠错', { wrongChar: wrong, expected });
  }

  function hideTypingAid() {
    if (S.race) S.race.hintOpen = false;
    els.typingAid.classList.add('hidden');
  }

  function updateTypingAid(now) {
    const r = S.race;
    if (!r || !r.active || r.finished || !S.playing || r.hintOpen) return;
    if (now < r.hintSuppressedUntil) return;
    if (!r.lastInputAt) r.lastInputAt = now;
    if (now - r.lastInputAt >= 6000) showTypingAid('无输入 6 秒');
  }

  els.aidClose.addEventListener('click', () => {
    hideTypingAid();
    if (S.race) S.race.hintSuppressedUntil = Date.now() + 8000;
  });

  function scrollCaretIntoView(container) {
    const cur = container.querySelector('.cur');
    if (!cur) return;
    const cr = cur.getBoundingClientRect();
    const pr = container.getBoundingClientRect();
    if (cr.top < pr.top + 24 || cr.bottom > pr.bottom - 24) {
      container.scrollTop += cr.top - pr.top - container.clientHeight / 2;
    }
  }

  function raceType(ch) {
    const r = S.race;
    if (!r || r.finished || !r.active) return;
    if (r.typed.length >= r.text.length) return;
    const i = r.typed.length;
    const expected = r.text[i];
    r.lastInputAt = Date.now();
    r.typed += ch;
    r.keys++;
    if (r.text[i] !== ch) {
      r.errors++;
      r.wrongStreak++;
      r.wrongTotal++;
      if (S.hintMode === 'instant') {
        showWrongKeyAid(ch, expected);
      } else if (r.wrongStreak >= 2 || r.wrongTotal >= 3) {
        showTypingAid(r.wrongStreak >= 2 ? '连续错按' : '多次错按');
      }
    } else if (r.text.startsWith(r.typed)) {
      r.wrongStreak = 0;
      r.wrongTotal = 0;
      hideTypingAid();
    }
    if (ch === '\n' && r.text.startsWith(r.typed)) {
      const rest = r.text.slice(r.typed.length);
      const m = rest.match(/^ +/);
      if (m) r.typed += m[0];
    }
    renderRaceCode();
    if (r.typed === r.text) {
      finishRaceLocal();
    } else {
      if (r.text.startsWith(r.typed)) {
        r.wrongStreak = 0;
        r.wrongTotal = 0;
        hideTypingAid();
      }
      scheduleRaceSend();
    }
  }

  function raceBackspace() {
    const r = S.race;
    if (!r || r.finished || !r.active || !r.typed.length) return;
    r.lastInputAt = Date.now();
    r.typed = r.typed.slice(0, -1);
    renderRaceCode();
    if (r.text.startsWith(r.typed)) {
      r.wrongStreak = 0;
      r.wrongTotal = 0;
      hideTypingAid();
    } else if (r.hintOpen) {
      showTypingAid('退格修正中');
    }
    scheduleRaceSend();
  }

  function raceTab() {
    const r = S.race;
    if (!r || !r.tabComplete || r.finished || !r.active) return;
    const insert = HacknetTab.tabInsertion(r.typed, r.text);
    if (!insert) return;
    r.lastInputAt = Date.now();
    r.typed += insert;
    r.keys++;
    renderRaceCode();
    if (r.text.startsWith(r.typed)) {
      r.wrongStreak = 0;
      r.wrongTotal = 0;
      hideTypingAid();
    }
    if (r.typed === r.text) finishRaceLocal();
    else scheduleRaceSend();
  }

  function finishRaceLocal() {
    const r = S.race;
    r.finished = true;
    r.active = false;
    hideTypingAid();
    if (r.sendTimer) {
      clearTimeout(r.sendTimer);
      r.sendTimer = null;
    }
    if (S.me) {
      updateRacer(S.me.id, r.text.length, r.text.length, wpmOf(r.text.length, r.startedAt), true);
    }
    if (els.mobileInput) els.mobileInput.disabled = true;
    els.raceProgressLabel.textContent = r.text.length + ' / ' + r.text.length;
    pushRaceInput();
  }

  function scheduleRaceSend() {
    const r = S.race;
    if (!r || r.sendTimer) return;
    r.sendTimer = setTimeout(() => {
      r.sendTimer = null;
      pushRaceInput();
    }, 60);
  }

  let mobileComposing = false;
  let mobileSetting = false;

  function syncMobileInput() {
    const r = S.race;
    if (!MOBILE_UI || mobileComposing || !r || r.finished || !r.active || !S.playing) return;
    let value = String(els.mobileInput.value || '').replace(/\r/g, '');
    if (value.length > r.text.length) value = value.slice(0, r.text.length);
    if (value === r.typed) return;
    const old = r.typed;
    r.typed = value;
    r.lastInputAt = Date.now();
    if (value.length > old.length) {
      for (let i = old.length; i < value.length; i++) {
        r.keys++;
        if (value[i] !== r.text[i]) {
          r.errors++;
          r.wrongStreak++;
          r.wrongTotal++;
          if (S.hintMode === 'instant') {
            showWrongKeyAid(value[i], r.text[i]);
          } else if (r.wrongStreak >= 2 || r.wrongTotal >= 3) {
            showTypingAid(r.wrongStreak >= 2 ? '连续错按' : '多次错按');
          }
        } else {
          r.wrongStreak = 0;
        }
      }
    } else {
      r.wrongStreak = 0;
    }
    if (value.endsWith('\n') && r.text.startsWith(value)) {
      const m = r.text.slice(value.length).match(/^ +/);
      if (m) {
        value += m[0];
        r.typed = value;
        r.keys += m[0].length;
      }
    }
    if (r.text.startsWith(r.typed)) {
      r.wrongStreak = 0;
      r.wrongTotal = 0;
      hideTypingAid();
    }
    if (els.mobileInput.value !== value) {
      mobileSetting = true;
      els.mobileInput.value = value;
      mobileSetting = false;
    }
    renderRaceCode();
    if (r.typed === r.text) finishRaceLocal();
    else scheduleRaceSend();
  }

  if (els.mobileInput) {
    els.mobileInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const input = els.mobileInput;
      const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
      const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
      try { input.setRangeText('\n', start, end, 'end'); } catch (_) { input.value = input.value.slice(0, start) + '\n' + input.value.slice(end); }
      syncMobileInput();
    });
    els.mobileInput.addEventListener('compositionstart', () => { mobileComposing = true; });
    els.mobileInput.addEventListener('compositionend', () => {
      mobileComposing = false;
      syncMobileInput();
    });
    els.mobileInput.addEventListener('input', () => {
      if (mobileSetting) return;
      syncMobileInput();
    });
  }

  if (els.mobileTabBtn) {
    els.mobileTabBtn.addEventListener('pointerdown', (e) => e.preventDefault());
    els.mobileTabBtn.addEventListener('click', () => {
      if (!MOBILE_UI) return;
      raceTab();
      if (S.race && els.mobileInput) {
        els.mobileInput.value = S.race.typed;
        const end = els.mobileInput.value.length;
        try { els.mobileInput.setSelectionRange(end, end); } catch (_) {}
        focusSink();
      }
    });
  }

  if (els.hackTabBtn) {
    els.hackTabBtn.addEventListener('pointerdown', (e) => e.preventDefault());
    els.hackTabBtn.addEventListener('click', () => {
      if (S.view !== 'battle' || !els.hackInput || els.hackInput.disabled) return;
      hackTabComplete();
      focusHackInput();
    });
  }

  const bindHackHistory = (btn, delta) => {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => e.preventDefault());
    btn.addEventListener('click', () => {
      if (S.view !== 'battle' || !els.hackInput || els.hackInput.disabled) return;
      hackHistory(delta);
      focusHackInput();
    });
  };
  bindHackHistory(els.hackPrevBtn, -1);
  bindHackHistory(els.hackNextBtn, 1);

  function pushRaceInput() {
    const r = S.race;
    if (!r) return;
    send({ t: 'raceInput', input: r.typed, keys: r.keys, errors: r.errors });
  }

  function onEndlessRest(msg) {
    S.playing = false;
    hideTypingAid();
    if (S.race) S.race.active = false;
    if (els.mobileInput) els.mobileInput.disabled = true;
    S.rest = { until: msg.restUntil || Date.now() + 5000, round: msg.round || 1 };
    els.restRound.textContent = String(msg.round || 1);
    els.restWinner.textContent = (msg.winnerName || '本轮结束') + ' 完成本轮';
    els.restSub.textContent = '5 秒休息后自动进入下一轮';
    els.restCount.textContent = '5';
    els.endlessRest.classList.remove('hidden');
  }

  function hideEndlessRest() {
    S.rest = null;
    els.endlessRest.classList.add('hidden');
  }

  function onRaceEnd(msg) {
    endCommon();
    S.results = msg;
    renderResults(msg);
    showView('results');
  }

  /* =========================================================
   * 攻防
   * ========================================================= */

  /* =========================================================
   * Hacknet 指令对战
   * ========================================================= */

  function setupHack(msg) {
    S.battle = null;
    S.hack = {
      score: 0,
      board: (msg.players || []).map((p) => ({ ...p, score: 0, ip: null })),
      targetId: null,
      targetName: null,
      targetIp: null,
      probed: false,
      ports: [],
      cracked: [],
      access: false,
      files: [],
      ownFiles: [],
      blockedUntil: 0,
      memMax: 0,
      memUsed: 0,
      queue: [],
      known: [],
      busyUntil: 0,
      busyCommand: null,
      busyStartedAt: 0,
      busyDuration: 1,
      history: [],
      historyIndex: -1,
      historyDraft: '',
      logSelected: null,
    };

    const botMode = Boolean(S.room && S.room.mode === 'bot');
    const meleeMode = Boolean(S.room && S.room.mode === 'melee');
    els.battleBadge.textContent = meleeMode ? 'Hacknet 混战' : botMode ? '人机测试' : '攻防战';
    els.battleBadge.className = 'badge ' + (meleeMode ? 'melee' : botMode ? 'bot' : 'battle');
    els.meleeAlarm.classList.add('hidden');
    els.battleTimer.textContent = fmtClock(msg.duration);
    els.battleTimer.classList.remove('urgent');
    els.hackOutput.replaceChildren();
    els.hackInput.value = '';
    els.hackInput.disabled = true;
    els.hackBusy.classList.add('hidden');
    appendHackLine('HACKNET REMOTE SHELL', 'sys');
    appendHackLine('node ' + (S.room && S.room.youIp ? S.room.youIp : S.net.ip || 'unknown'), 'dim');
    appendHackLine('输入 help 查看可用指令', 'dim');
    renderHack();
  }

  function appendHackLine(text, cls) {
    if (text == null) return;
    const lines = String(text).split('\n');
    for (const line of lines) {
      const node = el('div', 'hack-line' + (cls ? ' hack-' + cls : ''), line);
      els.hackOutput.append(node);
    }
    while (els.hackOutput.children.length > 240) {
      els.hackOutput.firstChild.remove();
    }
    els.hackOutput.scrollTop = els.hackOutput.scrollHeight;
  }

  function onHackQueue(msg) {
    appendHackLine(
      '[QUEUED] ' + msg.cmd + (msg.arg ? ' ' + msg.arg : '') + ' · 位置 ' + msg.position,
      'dim'
    );
  }

  function onHackState(msg) {
    const h = S.hack;
    h.score = Number(msg.score) || 0;
    h.board = Array.isArray(msg.board) ? msg.board : h.board;
    h.targetId = msg.targetId || null;
    h.targetName = msg.targetName || null;
    h.targetIp = msg.targetIp || null;
    h.probed = Boolean(msg.probed);
    h.ports = Array.isArray(msg.ports) ? msg.ports : [];
    h.cracked = Array.isArray(msg.cracked) ? msg.cracked : [];
    h.access = Boolean(msg.access);
    h.recrack = Boolean(msg.recrack);
    h.firewall = msg.firewall || null;
    h.files = Array.isArray(msg.files) ? msg.files : [];
    h.ownFiles = Array.isArray(msg.ownFiles) ? msg.ownFiles : [];
    h.blockedUntil = Number(msg.blockedUntil) || 0;
    h.memMax = Number(msg.memMax) || 0;
    h.memUsed = Number(msg.memUsed) || 0;
    h.queue = Array.isArray(msg.queue) ? msg.queue : [];
    h.known = Array.isArray(msg.known) ? msg.known : [];
    h.busyUntil = Number(msg.busyUntil) || 0;
    h.busyCommand = msg.busyCommand || null;
    renderHack();
  }

  function onHackStart(msg) {
    const h = S.hack;
    h.busyUntil = Number(msg.endsAt) || 0;
    h.busyCommand = { cmd: msg.cmd, arg: msg.arg || '' };
    h.busyStartedAt = Date.now();
    h.busyDuration = Math.max(1, (Number(msg.endsAt) || 0) - (Number(msg.serverNow) || Date.now()));
    if (!h.blockedUntil || serverNow() >= h.blockedUntil) {
      els.hackInput.disabled = false;
    }
    els.hackBusy.classList.remove('hidden');
    els.hackBusyText.textContent = '执行 ' + msg.cmd + (msg.arg ? ' ' + msg.arg : '') + ' …';
    els.hackBusyBar.style.width = '0%';
  }

  function onHackResult(msg) {
    const h = S.hack;
    h.busyUntil = 0;
    h.busyCommand = null;
    h.score = Number(msg.score) || h.score;
    els.hackBusy.classList.add('hidden');
    if (!h.blockedUntil || serverNow() >= h.blockedUntil) {
      els.hackInput.disabled = false;
      focusHackInput();
    }
    appendHackLine((msg.ok ? '[OK] ' : '[FAIL] ') + (msg.text || ''), msg.ok ? 'ok' : 'err');
    updateHackLock();
    renderHack();
  }

  function updateHackLock() {
    const h = S.hack;
    const left = Math.max(0, (h.blockedUntil || 0) - serverNow());
    if (left > 0) {
      els.hackLocked.classList.remove('hidden');
      els.hackLockedText.textContent = Math.ceil(left / 1000) + 's';
      els.hackInput.disabled = true;
    } else {
      els.hackLocked.classList.add('hidden');
      if (S.playing && S.view === 'battle') {
        els.hackInput.disabled = false;
      }
    }
  }

  function renderHackFiles() {
    const h = S.hack;
    const targetFiles = Array.isArray(h.files) ? h.files : [];
    els.hackFileCount.textContent = h.access ? String(targetFiles.length) : '—';
    els.hackFilesList.replaceChildren();

    if (!h.access) {
      els.hackFilesList.append(el('div', 'hack-files-empty', 'porthack 后显示目标文件'));
    } else if (!targetFiles.length) {
      els.hackFilesList.append(el('div', 'hack-files-empty', '目标文件为空'));
    } else {
      for (const file of targetFiles) {
        const row = el(
          'div',
          'hack-file-row ' +
            (file.deleted ? 'deleted' : file.downloaded ? 'downloaded' : 'available')
        );
        row.append(el('span', 'hf-name', file.path || file.name));
        row.append(el('span', 'hf-points', file.points + ' pts'));
        row.append(
          el(
            'span',
            'hf-status',
            file.deleted ? '已删除 · 目标已扣分' : file.downloaded ? '已下载' : '可用 · rm 可删'
          )
        );
        els.hackFilesList.append(row);
      }
    }

    els.hackOwnFiles.replaceChildren();
    const own = Array.isArray(h.ownFiles) ? h.ownFiles : [];
    if (!own.length) {
      els.hackOwnFiles.append(el('div', 'hack-files-empty', '无本机文件'));
    } else {
      for (const file of own) {
        const row = el('div', 'hack-file-row ' + (file.deleted ? 'deleted' : 'available'));
        row.append(el('span', 'hf-name', file.path || file.name));
        row.append(el('span', 'hf-points', file.points + ' pts'));
        row.append(el('span', 'hf-status', file.deleted ? '被删除 · 已扣分' : '在线'));
        els.hackOwnFiles.append(row);
      }
    }
  }

  function focusHackInput() {
    if (S.view !== 'battle') return;
    try {
      els.hackInput.focus({ preventScroll: true });
    } catch (_) {
      els.hackInput.focus();
    }
  }

  function focusGameInput() {
    if (S.view === 'race') focusSink();
    else if (S.view === 'battle' && !els.hackInput.disabled) focusHackInput();
  }

  function queueLogDelete(scope, entry) {
    const now = Date.now();
    if (now < (S.fs.logBusyUntil || 0)) {
      toast('日志删除需要逐条等待 2 秒', 'info');
      return false;
    }
    S.fs.logBusyUntil = now + 2000;
    toast('删除日志文件… 2 秒', 'info');
    setTimeout(() => {
      send({ t: 'netLogDelete', scope, ids: [entry.id] });
    }, 2000);
    return true;
  }

  function renderHackLogs() {
    const targetMode = Boolean(S.net.targetId);
    const logs = targetMode ? S.net.targetLogs || [] : S.net.logs || [];
    const scope = targetMode ? 'target' : 'own';
    els.hackLogCount.textContent = String(logs.length);
    els.hackLogFiles.replaceChildren();

    if (!logs.length) {
      els.hackLogFiles.append(el('div', 'hack-files-empty', '没有日志文件'));
      els.hackLogPreview.textContent = '选择日志查看';
      return;
    }

    for (const entry of logs) {
      const row = el(
        'div',
        'hack-log-row' + (S.hack.logSelected === entry.id ? ' active' : '')
      );
      row.append(el('span', null, fsLogName(entry)));
      const del = el('button', 'hack-log-del', '×');
      del.type = 'button';
      del.title = '删除日志（2 秒）';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (queueLogDelete(scope, entry)) {
          if (S.hack.logSelected === entry.id) S.hack.logSelected = null;
          renderHackLogs();
        }
      });
      row.append(del);
      row.addEventListener('click', () => {
        S.hack.logSelected = entry.id;
        renderHackLogs();
      });
      els.hackLogFiles.append(row);
    }

    const selected = logs.find((entry) => entry.id === S.hack.logSelected) || null;
    if (!selected) {
      S.hack.logSelected = null;
      els.hackLogPreview.textContent = '选择日志查看';
    } else {
      els.hackLogPreview.textContent = fsLogText(selected);
    }
  }

  function renderHack() {
    const h = S.hack;
    els.hackScore.textContent = String(h.score || 0);

    els.hackBoard.replaceChildren();
    for (const p of h.board) {
      const card = el(
        'div',
        'hack-card' +
          (S.me && p.id === S.me.id ? ' me' : '') +
          (h.targetId === p.id ? ' target' : '') +
          (p.bot ? ' bot' : '')
      );
      const name = el('div', 'hack-card-name');
      name.append(document.createTextNode(p.name || '节点'));
      if (p.bot) name.append(el('span', 'hack-ai', 'AI'));
      if (p.faction) name.append(el('span', 'hack-ai', p.faction === 'AI' ? 'AI阵营' : 'F' + p.faction));
      if (S.me && p.id === S.me.id) name.append(el('span', 'hack-ai', 'YOU'));
      card.append(name);
      card.append(el('div', 'hack-card-score', String(p.score || 0)));
      const cardIp =
        S.me && p.id === S.me.id
          ? (S.room && S.room.youIp) || S.net.ip || null
          : p.ip;
      card.append(el('div', 'hack-card-ip', cardIp || '???.???.???.???'));
      els.hackBoard.append(card);
    }

    els.hackIp.textContent = (S.room && S.room.youIp) || S.net.ip || '—';
    els.hackTarget.textContent = h.targetId
      ? (h.targetName || '目标') + ' · ' + (h.targetIp || '') + (h.recrack ? ' · 再次破解' : '')
      : '—';
    els.hackPorts.textContent = h.probed
      ? 'open ' +
        (h.ports
          .map((p) => (typeof p === 'string' ? p : p.port + '/' + p.label))
          .join(' ') || '—') +
        ' / cracked ' +
        (h.cracked
          .map((service) => {
            const def = h.ports.find((p) => p.service === service);
            return def ? def.port + '/' + def.label : service;
          })
          .join(' ') || '—') +
        (h.firewall
          ? ' / FW ' + (h.firewall.solved ? 'DOWN' : 'ACTIVE ' + h.firewall.analyze + '/6')
          : '')
      : '未探测';
    els.hackAccess.textContent = h.access ? 'YES' : 'NO';
    els.hackMem.textContent = (h.memUsed || 0) + '/' + (h.memMax || 0);
    els.hackQueue.textContent = String((h.queue || []).length);
    renderHackFiles();
    renderHackLogs();
    updateHackLock();
  }

  function updateHackBusy() {
    const h = S.hack;
    const now = serverNow();
    if (!h.busyUntil || now >= h.busyUntil) {
      els.hackBusy.classList.add('hidden');
      return;
    }
    const left = h.busyUntil - now;
    const total = Math.max(1, h.busyDuration || 1);
    const pct = Math.min(100, Math.max(0, ((total - left) / total) * 100));
    els.hackBusy.classList.remove('hidden');
    els.hackBusyText.textContent =
      '执行 ' + (h.busyCommand ? h.busyCommand.cmd : '') + ' · ' + Math.ceil(left / 1000) + 's';
    els.hackBusyBar.style.width = pct + '%';
  }

  function hackCompleteToken(prefix, candidates) {
    const matches = candidates.filter((c) => c.startsWith(prefix));
    if (!matches.length) return null;
    let common = matches[0];
    for (const item of matches.slice(1)) {
      let i = 0;
      while (i < common.length && i < item.length && common[i] === item[i]) i++;
      common = common.slice(0, i);
    }
    return common.length > prefix.length ? common : null;
  }

  function hackTabComplete() {
    const input = els.hackInput;
    const value = input.value;
    const pos = input.selectionStart == null ? value.length : input.selectionStart;
    const before = value.slice(0, pos);
    const after = value.slice(pos);
    const endsSpace = /\s$/.test(before);
    const tokens = before.trim().split(/\s+/).filter(Boolean);

    if (!tokens.length) return;
    let candidates = null;
    let prefix = '';

    if (tokens.length === 1 && !endsSpace) {
      prefix = tokens[0];
      candidates = HACK_COMMANDS;
    } else if (tokens[0] === 'connect' && tokens.length === 2 && !endsSpace) {
      prefix = tokens[1];
      candidates = S.hack.known.map((item) => item.ip);
    } else if (tokens[0] === 'download' && tokens.length === 2 && !endsSpace) {
      prefix = tokens[1];
      candidates = S.hack.files.filter((item) => !item.deleted).map((item) => item.path || item.name);
    } else if (tokens[0] === 'rm' && tokens.length === 2 && !endsSpace) {
      prefix = tokens[1];
      candidates = S.hack.files.filter((item) => !item.deleted).map((item) => item.path || item.name);
    } else {
      return;
    }

    const completed = hackCompleteToken(prefix, candidates);
    if (!completed) return;
    const start = before.length - prefix.length;
    input.value = value.slice(0, start) + completed + after;
    const caret = start + completed.length;
    input.setSelectionRange(caret, caret);
  }

  function hackHistory(delta) {
    const h = S.hack;
    if (!h.history.length) return;
    if (delta < 0) {
      if (h.historyIndex === -1) {
        h.historyDraft = els.hackInput.value;
        h.historyIndex = h.history.length;
      }
      h.historyIndex = Math.max(0, h.historyIndex - 1);
      els.hackInput.value = h.history[h.historyIndex];
    } else {
      if (h.historyIndex === -1) return;
      h.historyIndex++;
      if (h.historyIndex >= h.history.length) {
        h.historyIndex = -1;
        els.hackInput.value = h.historyDraft;
      } else {
        els.hackInput.value = h.history[h.historyIndex];
      }
    }
    const len = els.hackInput.value.length;
    els.hackInput.setSelectionRange(len, len);
  }

  function submitHackCommand(raw) {
    const text = String(raw || '').trim();
    if (!text) return;
    const h = S.hack;
    if (!h.history.length || h.history[h.history.length - 1] !== text) h.history.push(text);
    h.historyIndex = -1;
    h.historyDraft = '';
    appendHackLine('> ' + text, 'cmd');
    els.hackInput.value = '';

    const parts = text.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    if (cmd === 'help') {
      appendHackLine(HACK_HELP_LINES.join('\n'), 'dim');
      return;
    }
    if (cmd === 'clear') {
      els.hackOutput.replaceChildren();
      return;
    }
    send({ t: 'hackCmd', cmd, arg });
  }

  function onBattleEnd(msg) {
    endCommon();
    els.hackInput.disabled = true;
    S.results = msg;
    renderResults(msg);
    showView('results');
  }

  /* =========================================================
   * NET / IP 入侵
   * ========================================================= */

  function onNetState(msg) {
    const n = S.net;
    n.ip = msg.ip || n.ip;
    n.mode = msg.mode || null;
    n.targetId = msg.targetId || null;
    n.targetName = msg.targetName || null;
    n.targetIp = msg.targetIp || null;
    n.deadline = Number(msg.deadline) || 0;
    n.scanAt = Number(msg.scanAt) || 0;
    n.known = Array.isArray(msg.known) ? msg.known : [];
    n.logs = Array.isArray(msg.logs) ? msg.logs : [];
    n.targetLogs = Array.isArray(msg.targetLogs) ? msg.targetLogs : null;
    if (S.netScope === 'target' && !n.targetLogs) S.netScope = 'own';
    renderNet();
    if (S.fs.open) renderFs();
    if (S.view === 'battle') renderHackLogs();
  }

  function renderNet() {
    renderNetHud();
    if (S.netOpen) renderNetPanel();
  }

  function renderNetHud() {
    const n = S.net;
    if (els.raceNetIp) els.raceNetIp.textContent = n.ip || '—';
    if (els.battleNetIp) els.battleNetIp.textContent = n.ip || '—';
    if (els.battleNetTarget) {
      els.battleNetTarget.textContent = n.targetId
        ? 'TARGET ' + (n.targetName || '节点') + ' · ' + (n.targetIp || '')
        : 'TARGET —';
    }
    updateNetTimers();
  }

  function updateNetTimers() {
    const n = S.net;
    if (S.room && S.room.mode === 'bot') {
      if (els.battleNetTimer) {
        els.battleNetTimer.textContent = '人机测试';
        els.battleNetTimer.classList.remove('urgent');
      }
      if (els.netSheetTimer) els.netSheetTimer.textContent = '—';
      if (els.netTimerCard) els.netTimerCard.classList.add('hidden');
      return;
    }
    const battle = n.mode === 'battle';
    if (els.netTimerCard) {
      els.netTimerCard.classList.toggle('hidden', !battle || !n.deadline);
    }
    if (!n.deadline) {
      if (els.battleNetTimer) els.battleNetTimer.textContent = '反制 --:--';
      if (els.netSheetTimer) els.netSheetTimer.textContent = '--:--';
      return;
    }
    const left = Math.max(0, n.deadline - serverNow());
    if (els.battleNetTimer) {
      els.battleNetTimer.textContent = '反制 ' + fmtClock(left);
      els.battleNetTimer.classList.toggle('urgent', left <= 10000);
    }
    if (els.netSheetTimer) els.netSheetTimer.textContent = fmtClock(left);
    if (els.netTimerCard) els.netTimerCard.classList.toggle('urgent', left <= 10000);
  }

  function updateNetCooldowns() {
    if (!S.netOpen) return;
    const left = Math.max(0, (S.net.scanAt || 0) - serverNow());
    els.netScanBtn.disabled = left > 0;
    els.netScanInfo.textContent = left > 0 ? '冷却 ' + Math.ceil(left / 1000) + 's' : '就绪';
  }

  function openNet() {
    if (S.view !== 'race' && S.view !== 'battle') return;
    S.netOpen = true;
    els.netOverlay.classList.remove('hidden');
    document.body.classList.add('net-open');
    renderNetPanel();
    setTimeout(() => {
      try {
        els.netIpInput.focus({ preventScroll: true });
      } catch (_) {}
    }, 40);
  }

  function closeNet() {
    S.netOpen = false;
    els.netOverlay.classList.add('hidden');
    document.body.classList.remove('net-open');
    if (S.view === 'race' || S.view === 'battle') focusGameInput();
  }

  function renderNetPanel() {
    if (!S.netOpen) return;
    const n = S.net;
    els.netSheetIp.textContent = n.ip || '—';
    updateNetTimers();
    updateNetCooldowns();

    // 已知节点
    els.netKnown.replaceChildren();
    if (!n.known.length) {
      els.netKnown.append(el('li', 'net-empty', '还没有扫描到节点'));
    } else {
      for (const node of n.known) {
        const li = el('li');
        li.append(el('span', 'kn-name', node.name || '节点'));
        li.append(el('span', 'kn-ip', node.ip));
        const btn = el('button', 'btn tiny ghost kn-btn', n.targetId === node.id ? '当前' : '接入');
        btn.type = 'button';
        btn.disabled = n.targetId === node.id;
        btn.addEventListener('click', () => {
          els.netIpInput.value = node.ip;
          send({ t: 'netConnect', ip: node.ip });
        });
        li.append(btn);
        els.netKnown.append(li);
      }
    }

    // 当前目标
    if (n.targetId) {
      els.netTargetBox.classList.remove('hidden');
      els.netTargetBox.replaceChildren();
      const info = el('span');
      info.append(el('b', null, n.targetName || '目标'), document.createTextNode(' '));
      info.append(el('span', 'net-target-ip', n.targetIp || ''));
      els.netTargetBox.append(info);
      const renew = el('button', 'btn tiny ghost', '续期');
      renew.type = 'button';
      renew.addEventListener('click', () => {
        if (n.targetIp) send({ t: 'netConnect', ip: n.targetIp });
      });
      els.netTargetBox.append(renew);
      const drop = el('button', 'btn tiny ghost', '断开');
      drop.type = 'button';
      drop.addEventListener('click', () => send({ t: 'netDisconnect' }));
      els.netTargetBox.append(drop);
    } else {
      els.netTargetBox.classList.add('hidden');
      els.netTargetBox.replaceChildren();
    }

    // 日志 tab
    const targetLogs = Array.isArray(n.targetLogs) ? n.targetLogs : null;
    els.netTargetTab.disabled = !targetLogs;
    if (!targetLogs) S.netScope = 'own';
    els.netTargetTab.classList.toggle('active', S.netScope === 'target');
    const ownTab = els.netOverlay.querySelector('[data-scope="own"]');
    if (ownTab) ownTab.classList.toggle('active', S.netScope === 'own');

    renderNetLogs(S.netScope === 'target' ? targetLogs || [] : n.logs, S.netScope);
  }

  function renderNetLogs(list, scope) {
    els.netLogs.replaceChildren();
    if (!list.length) {
      els.netLogs.append(
        el('li', 'net-empty', scope === 'target' ? '目标日志为空' : '还没有操作记录')
      );
      return;
    }
    for (const entry of list) {
      const li = el('li', 'net-log-item kind-' + entry.kind);
      li.append(el('span', 'net-log-time', new Date(entry.t).toLocaleTimeString('zh-CN', { hour12: false })));
      li.append(el('span', 'net-log-kind', NET_KIND[entry.kind] || String(entry.kind).toUpperCase()));
      const text = el('span', 'net-log-text');
      if (entry.text) text.append(document.createTextNode(entry.text + ' '));
      if (entry.ip) text.append(el('b', 'net-log-ip', entry.ip));
      li.append(text);
      const del = el('button', 'net-log-del', '×');
      del.type = 'button';
      del.title = '删除这条日志';
      del.addEventListener('click', () => {
        send({ t: 'netLogDelete', scope, ids: [entry.id] });
      });
      li.append(del);
      els.netLogs.append(li);
    }
  }

  /* =========================================================
   * Hacknet 文件管理器
   * ========================================================= */

  function fsLogName(entry) {
    const d = new Date(entry.t);
    const p = (n) => String(n).padStart(2, '0');
    const stamp =
      d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      '_' + p(d.getHours()) + '-' + p(d.getMinutes()) + '-' + p(d.getSeconds());
    return (
      (entry.ip || 'local') +
      '_' + stamp +
      '_' + (NET_KIND[entry.kind] || entry.kind || 'EVENT').toUpperCase() +
      '.log'
    );
  }

  function fsLogText(entry) {
    return [
      'HACKNET NODE LOG',
      '----------------',
      'SOURCE  ' + (entry.ip || 'local'),
      'ACTION  ' + (NET_KIND[entry.kind] || entry.kind || 'event'),
      'TIME    ' + new Date(entry.t).toLocaleString('zh-CN', { hour12: false }),
      'DETAIL  ' + (entry.text || ''),
      '',
      'NODE    ' + (S.net.ip || 'unknown'),
    ].join('\n');
  }

  function fsEntries() {
    const cwd = S.fs.cwd;
    if (cwd === '/log') {
      return (Array.isArray(S.net.logs) ? S.net.logs : []).map((entry) => ({
        key: 'log:own:' + entry.id,
        kind: 'log',
        scope: 'own',
        entry,
        name: fsLogName(entry),
        size: fsLogText(entry).length,
        time: new Date(entry.t).toLocaleTimeString('zh-CN', { hour12: false }),
        content: fsLogText(entry),
      }));
    }
    if (cwd === '/remote') {
      const files =
        S.hack.access && S.hack.targetId
          ? (S.hack.files || [])
              .filter((file) => !file.deleted)
              .map((file) => ({
              key: 'remote:' + (file.path || file.name),
              kind: 'remote',
              name: file.path || file.name,
              size: (file.content || '').length,
              time: '—',
              content:
                'HACKNET REMOTE FILE\n' +
                '------------------\n' +
                'NODE    ' + (S.hack.targetIp || '') + '\n' +
                'NAME    ' + (file.path || file.name) + '\n' +
                'POINTS  ' + file.points + '\n' +
                'STATUS  ' + (file.downloaded ? 'downloaded' : 'available') + '\n\n' +
                (file.content || ''),
            }))
          : [];
      const logs = (Array.isArray(S.net.targetLogs) ? S.net.targetLogs : []).map((entry) => ({
        key: 'log:target:' + entry.id,
        kind: 'log',
        scope: 'target',
        entry,
        name: fsLogName(entry),
        size: fsLogText(entry).length,
        time: new Date(entry.t).toLocaleTimeString('zh-CN', { hour12: false }),
        content: fsLogText(entry),
      }));
      return files.concat(logs);
    }
    return (FS_STATIC[cwd] || [])
      .filter((file) => !S.fs.deleted.has(cwd + '/' + file.name))
      .map((file) => ({
        key: 'file:' + cwd + '/' + file.name,
        kind: 'file',
        path: cwd + '/' + file.name,
        name: file.name,
        size: file.content.length,
        time: '2026-11-29 23:00',
        content: file.content,
      }));
  }

  function selectedFsEntry() {
    return fsEntries().find((entry) => entry.key === S.fs.selected) || null;
  }

  function openFs() {
    if (S.netOpen) closeNet();
    S.fs.open = true;
    els.fsOverlay.classList.remove('hidden');
    renderFs();
  }

  function closeFs() {
    S.fs.open = false;
    els.fsOverlay.classList.add('hidden');
    if (S.view === 'race' || S.view === 'battle') focusGameInput();
  }

  function deleteFsEntry(entry) {
    if (!entry) return;
    if (entry.kind === 'remote') {
      toast('远程文件请用 download 指令获取', 'info');
      return;
    }
    if (entry.kind === 'log') {
      if (!queueLogDelete(entry.scope, entry.entry)) return;
    } else {
      S.fs.deleted.add(entry.path);
      toast('文件已删除', 'leave');
    }
    S.fs.selected = null;
    renderFs();
  }

  function renderFs() {
    els.fsPath.textContent = S.fs.cwd + '  ·  ' + (S.net.ip || 'no node');

    els.fsDirs.replaceChildren();
    for (const dir of FS_DIRS) {
      const btn = el('button', 'fs-dir' + (S.fs.cwd === dir.path ? ' active' : ''), dir.icon + '  ' + dir.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        S.fs.cwd = dir.path;
        S.fs.selected = null;
        renderFs();
      });
      els.fsDirs.append(btn);
    }

    const entries = fsEntries();
    const selected = entries.find((entry) => entry.key === S.fs.selected) || null;
    if (!selected) S.fs.selected = null;

    els.fsCount.textContent = entries.length + ' 个文件';
    els.fsList.replaceChildren();
    if (!entries.length) {
      const message =
        S.fs.cwd === '/remote'
          ? 'porthack 成功后这里会出现目标文件与日志'
          : S.fs.cwd === '/log'
            ? '还没有日志'
            : '目录为空';
      els.fsList.append(el('li', 'fs-empty', message));
    }

    for (const entry of entries) {
      const row = el(
        'li',
        'fs-row' +
          (entry.kind === 'log' ? ' log' : '') +
          (entry.kind === 'remote' ? ' remote' : '') +
          (selected && selected.key === entry.key ? ' active' : '')
      );
      row.append(el('span', 'fs-icon', entry.kind === 'log' ? '!' : entry.kind === 'remote' ? '↑' : '·'));
      row.append(el('span', 'fs-name', entry.name));
      row.append(el('span', 'fs-size', entry.size + ' B'));
      row.append(el('span', 'fs-time', entry.time));
      if (entry.kind === 'remote') {
        row.append(el('span', 'fs-del', '·'));
      } else {
        const del = el('button', 'fs-del', '×');
        del.type = 'button';
        del.title = '删除文件';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteFsEntry(entry);
        });
        row.append(del);
      }
      row.addEventListener('click', () => {
        S.fs.selected = entry.key;
        renderFs();
      });
      els.fsList.append(row);
    }

    els.fsFileName.textContent = selected ? selected.name : '选择文件';
    els.fsDelete.disabled = !selected || selected.kind === 'remote';
    if (selected) {
      els.fsContent.textContent = selected.content;
    } else {
      els.fsContent.textContent =
        S.fs.cwd === '/remote' ? '接入目标后才能读取远程日志' : '点击文件查看内容';
    }
  }

  /* =========================================================
   * 结算
   * ========================================================= */

  function endCommon() {
    S.playing = false;
    hideTypingAid();
    els.meleeAlarm.classList.add('hidden');
    clearInterval(S.countdownTimer);
    els.countdown.classList.add('hidden');
    S.game = null;
    if (S.race) {
      S.race.active = false;
      S.race.finished = true;
      if (S.race.sendTimer) {
        clearTimeout(S.race.sendTimer);
        S.race.sendTimer = null;
      }
    }
  }

  function onMeleeAlarm(msg) {
    if (!msg.active) {
      els.meleeAlarm.classList.add('hidden');
      return;
    }
    const list = (msg.bots || []).map((b) => b.name + ' ' + (b.ip || '—')).join(' · ');
    els.meleeAlarmText.textContent = list || '无最近断开目标';
    els.meleeAlarm.dataset.until = String(msg.until || 0);
    els.meleeAlarm.classList.remove('hidden');
  }

  function renderResults(msg) {
    const isRace = msg.mode === 'race';
    const isHack = msg.mode === 'hack';
    const isMelee = Boolean(msg.melee);
    const rows = msg.results || [];
    const winner = rows[0];

    els.trophy.textContent = '🏆';
    if (winner) {
      const you = S.me && winner.id === S.me.id;
      els.winnerName.textContent = winner.name + (you ? '（你）' : '') + ' 获胜';
      els.resultsSub.textContent = isRace
        ? '共 ' + winner.total + ' 字符 · 用时 ' + fmtSeconds(winner.finishTime) + ' · ' + winner.wpm + ' WPM · 准确率 ' + winner.acc + '%'
        : isHack
          ? '得分 ' + winner.score + ' · 破解 ' + winner.cracks + ' 个端口 · ' + winner.porthacks + ' 次 Porthack · 下载 ' + winner.downloads + ' 个文件'
          : '—';
    } else {
      els.winnerName.textContent = '本局结束';
      els.resultsSub.textContent = '没有记录';
    }
    if (msg.reason === 'timeout') {
      els.resultsSub.textContent += ' · 时间到';
    }

    const cols = isRace
      ? ['#', '玩家', 'WPM', '准确率', '进度', '用时']
      : isHack
        ? isMelee
          ? ['#', '玩家', '阵营', '分数', '端口', 'Porthack', '文件']
          : ['#', '玩家', '分数', '端口', 'Porthack', '文件']
        : ['#', '玩家'];
    const headRow = el('tr');
    for (const c of cols) headRow.append(el('th', null, c));
    els.resultsHead.replaceChildren(headRow);

    const frag = document.createDocumentFragment();
    const medals = ['🥇', '🥈', '🥉'];
    rows.forEach((r, i) => {
      const tr = el('tr', S.me && r.id === S.me.id ? 'me' : '');
      tr.append(el('td', 'rank', medals[i] || String(i + 1)));

      const nameTd = el('td', 'pname', r.name + (S.me && r.id === S.me.id ? '（你）' : ''));
      if (S.room && r.id === S.room.hostId) nameTd.append(el('span', 'host-star', ' ★'));
      tr.append(nameTd);

      if (isRace) {
        tr.append(el('td', 'num strong', String(r.wpm)));
        tr.append(el('td', 'num', r.acc + '%'));
        tr.append(el('td', 'num', r.matched + ' / ' + r.total));
        const timeTd = el('td');
        if (r.done) {
          timeTd.append(el('span', 'tag-done', fmtSeconds(r.finishTime)));
        } else {
          timeTd.append(el('span', 'tag-dnf', '未完成'));
        }
        tr.append(timeTd);
      } else if (isHack) {
        if (isMelee) {
          tr.append(el('td', 'num', r.faction === 'AI' ? 'AI 阵营' : r.faction ? '阵营 ' + r.faction : '—'));
        }
        tr.append(el('td', 'num strong', String(r.score)));
        tr.append(el('td', 'num', String(r.cracks)));
        tr.append(el('td', 'num', String(r.porthacks)));
        tr.append(el('td', 'num', String(r.downloads)));
      }
      frag.append(tr);
    });
    els.resultsBody.replaceChildren(frag);

    S.restartTapAt = 0;
    S.restartTapKey = '';
    refreshResultsControls();
  }

  function onRestartState(msg) {
    S.restart = msg;
    refreshResultsControls();
  }

  function restartUiInfo() {
    const isBotRoom = Boolean(S.room && (S.room.mode === 'bot' || S.room.mode === 'racebot' || S.room.mode === 'melee'));
    const humans = S.room ? S.room.players.filter((p) => !p.bot).length : 1;
    const need = (S.restart && S.restart.need) || Math.max(1, humans);
    const votes = (S.restart && S.restart.votes) || [];
    const ready = Boolean(S.me && votes.includes(S.me.id));
    return { isBotRoom, need, votes, ready, keyLabel: isBotRoom ? 'Space' : 'Enter' };
  }

  function refreshResultsControls() {
    const { need, votes, ready, keyLabel } = restartUiInfo();
    els.againBtn.classList.remove('hidden');
    els.againBtn.textContent = ready ? '已准备' : '准备重开';
    els.againBtn.disabled = ready;
    const progress = votes.length + '/' + need + ' 已准备';
    els.resultsHint.textContent = ready
      ? '已准备 · ' + progress + ' · 等待其他人'
      : '按 ' + keyLabel + ' 两次重新开始 · ' + progress;
  }

  /* =========================================================
   * 输入处理
   * ========================================================= */

  function isTyping() {
    if (S.netOpen || S.fs.open) return false;
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'AUDIO' || ae.closest('#musicPanel'))) return false;
    if (!S.playing || !S.game) return false;
    if (S.view === 'race') return Boolean(S.race && !S.race.finished);
    return false;
  }

  function typeChar(ch) {
    if (S.view === 'race') raceType(ch);
  }

  function backspace() {
    if (S.view === 'race') raceBackspace();
  }

  function tabComplete() {
    if (S.view === 'race') raceTab();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.timedGate.classList.contains('hidden')) {
        e.preventDefault();
        closeTimedGate();
        applyCreateMode('race');
        return;
      }
      if (!els.meleeGate.classList.contains('hidden')) {
        e.preventDefault();
        closeMeleeGate();
        applyCreateMode('race');
        return;
      }
      if (S.fs.open) {
        e.preventDefault();
        closeFs();
        return;
      }
      if (S.netOpen) {
        e.preventDefault();
        closeNet();
        return;
      }
      if (S.view === 'race' && S.room && S.room.mode === 'race') {
        e.preventDefault();
        send({ t: 'leaveRoom' });
        hideEndlessRest();
        return;
      }
    }
    if (S.view === 'results' && S.room) {
      const botRoom = S.room.mode === 'bot' || S.room.mode === 'racebot' || S.room.mode === 'melee';
      const wanted = botRoom ? ' ' : 'Enter';
      if (e.key === wanted && !e.repeat) {
        e.preventDefault();
        const now = Date.now();
        if (S.restartTapKey === wanted && now - S.restartTapAt < 700) {
          S.restartTapKey = '';
          S.restartTapAt = 0;
          send({ t: 'restartVote' });
        } else {
          S.restartTapKey = wanted;
          S.restartTapAt = now;
        }
        return;
      }
    }
    if (e.isComposing) return;
    if (MOBILE_UI && document.activeElement === els.mobileInput) return;
    if (!isTyping()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      backspace();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      typeChar('\n');
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      tabComplete();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      typeChar(' ');
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      typeChar(e.key);
    }
  });

  document.addEventListener('paste', (e) => {
    if (isTyping()) e.preventDefault();
  });

  document.addEventListener('click', (e) => {
    if (S.view === 'race' || S.view === 'battle') {
      const panel = e.target.closest('.code-card');
      if (panel) focusSink();
    }
  });

  /* =========================================================
   * 本地音乐播放器
   * ========================================================= */

  function renderMusicList() {
    els.musicList.replaceChildren();
    if (!S.music.tracks.length) {
      els.musicList.append(el('li', 'music-empty', '还没有选择音频'));
      return;
    }
    S.music.tracks.forEach((track, i) => {
      const li = el('li', i === S.music.index ? 'active' : '');
      const btn = el('button', 'music-item', track.name);
      btn.type = 'button';
      btn.addEventListener('click', () => playMusic(i));
      li.append(btn);
      els.musicList.append(li);
    });
  }

  function playMusic(index) {
    const tracks = S.music.tracks;
    if (!tracks.length) return;
    const i = ((index % tracks.length) + tracks.length) % tracks.length;
    S.music.index = i;
    els.musicAudio.src = tracks[i].url;
    els.musicNow.textContent = tracks[i].name;
    renderMusicList();
    els.musicAudio.play().catch(() => {});
  }

  function musicStep(delta) {
    if (!S.music.tracks.length) return;
    if (S.music.index < 0) playMusic(0);
    else playMusic(S.music.index + delta);
  }

  function closeMusic() {
    els.musicPanel.classList.add('hidden');
    if (S.view === 'race' || S.view === 'battle') focusGameInput();
  }

  els.musicBtn.addEventListener('click', () => {
    if (els.musicPanel.classList.contains('hidden')) els.musicPanel.classList.remove('hidden');
    else closeMusic();
  });
  els.musicClose.addEventListener('click', closeMusic);
  els.musicPick.addEventListener('click', () => els.musicFile.click());
  els.musicFile.addEventListener('change', () => {
    const files = Array.from(els.musicFile.files || []).filter(
      (f) => !f.type || f.type.startsWith('audio/')
    );
    if (!files.length) return;
    for (const track of S.music.tracks) URL.revokeObjectURL(track.url);
    S.music.tracks = files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
    S.music.index = -1;
    els.musicFile.value = '';
    playMusic(0);
  });
  els.musicPrev.addEventListener('click', () => musicStep(-1));
  els.musicNext.addEventListener('click', () => musicStep(1));
  els.musicAudio.addEventListener('ended', () => musicStep(1));
  els.musicAudio.addEventListener('play', () => els.musicBtn.classList.add('playing'));
  els.musicAudio.addEventListener('pause', () => els.musicBtn.classList.remove('playing'));
  renderMusicList();

  /* =========================================================
   * Toast
   * ========================================================= */

  function toast(text, level) {
    const node = el('div', 'toast' + (level && level !== 'info' ? ' ' + level : ''), text);
    els.toasts.append(node);
    setTimeout(() => node.remove(), 2800);
  }

  /* =========================================================
   * 事件绑定
   * ========================================================= */

  els.nameInput.addEventListener('input', () => {
    els.nameCounter.textContent = els.nameInput.value.length + '/12';
  });

  els.joinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = els.nameInput.value.trim().slice(0, 12);
    const name = typed || '玩家' + Math.floor(10 + Math.random() * 90);
    els.nameInput.value = name;
    els.nameCounter.textContent = name.length + '/12';
    S.helloName = name;
    storeSet('cr_name', name);
    send({ t: 'hello', name: name });
  });

  function isTimedMode(mode) {
    return mode === 'timedrace' || mode === 'racebot';
  }

  function applyHintMode(mode) {
    S.hintMode = mode === 'instant' ? 'instant' : 'smart';
    storeSet('cr_hint_mode', S.hintMode);
    for (const btn of els.hintModePick.querySelectorAll('button')) {
      btn.classList.toggle('active', btn.dataset.hint === S.hintMode);
    }
    els.hintModeDesc.textContent =
      S.hintMode === 'instant'
        ? '每次按错立刻显示按错键的位置'
        : '卡住或连续错按后提示目标键';
  }

  for (const btn of els.hintModePick.querySelectorAll('button')) {
    btn.addEventListener('click', () => applyHintMode(btn.dataset.hint));
  }
  applyHintMode(S.hintMode);

  function applyCreateMode(mode) {
    S.createMode = mode;
    els.practiceField.classList.toggle('hidden', mode !== 'race');
    for (const b of els.modePick.querySelectorAll('.mode-card')) {
      b.classList.toggle('selected', b.dataset.mode === mode);
    }
    const hackMode = mode === 'bot' || mode === 'battle' || mode === 'melee';
    if (hackMode) {
      els.langSelect.value = 'hacknet';
      els.langSelect.disabled = true;
    } else {
      els.langSelect.disabled = false;
    }
  }

  function openTimedGate(mode) {
    S.pendingMode = mode;
    els.timedGate.classList.remove('hidden');
  }

  function closeTimedGate() {
    S.pendingMode = null;
    els.timedGate.classList.add('hidden');
  }

  function openMeleeGate() {
    els.meleeGate.classList.remove('hidden');
  }

  function closeMeleeGate() {
    els.meleeGate.classList.add('hidden');
  }

  for (const btn of els.modePick.querySelectorAll('.mode-card')) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if (mode === 'melee' && !S.meleeAck) {
        openMeleeGate();
        return;
      }
      if (isTimedMode(mode) && !S.timedAck) {
        openTimedGate(mode);
        return;
      }
      applyCreateMode(mode);
    });
  }

  els.timedConfirm.addEventListener('click', () => {
    S.timedAck = true;
    const mode = S.pendingMode;
    closeTimedGate();
    if (mode) applyCreateMode(mode);
  });
  els.timedCancel.addEventListener('click', () => {
    closeTimedGate();
    applyCreateMode('race');
  });
  els.timedGate.addEventListener('click', (e) => {
    if (e.target === els.timedGate) closeTimedGate();
  });

  els.meleeConfirm.addEventListener('click', () => {
    S.meleeAck = true;
    closeMeleeGate();
    applyCreateMode('melee');
  });
  els.meleeCancel.addEventListener('click', () => {
    closeMeleeGate();
    applyCreateMode('race');
  });
  els.meleeGate.addEventListener('click', (e) => {
    if (e.target === els.meleeGate) closeMeleeGate();
  });

  applyCreateMode(S.createMode);

  els.createBtn.addEventListener('click', () => {
    if (S.createMode === 'melee' && !S.meleeAck) {
      openMeleeGate();
      return;
    }
    if (isTimedMode(S.createMode) && !S.timedAck) {
      openTimedGate(S.createMode);
      return;
    }
    send({
      t: 'createRoom',
      name: els.roomNameInput.value.trim(),
      mode: S.createMode,
      lang: S.createMode === 'bot' || S.createMode === 'battle' || S.createMode === 'melee' ? 'hacknet' : els.langSelect.value,
      diff: els.diffSelect.value,
      practice: S.createMode === 'race' && els.practiceToggle.checked,
    });
  });

  els.leaveRoomBtn.addEventListener('click', () => {
    send({ t: 'leaveRoom' });
  });

  els.startBtn.addEventListener('click', () => {
    send({ t: 'startGame' });
  });

  els.meleeApply.addEventListener('click', () => {
    send({
      t: 'meleeConfig',
      botCount: Number(els.meleeBotCount.value),
      factions: Number(els.meleeFactions.value),
    });
  });

  els.againBtn.addEventListener('click', () => {
    send({ t: 'restartVote' });
  });

  els.resultsLeaveBtn.addEventListener('click', () => {
    send({ t: 'leaveRoom' });
  });

  for (const btn of els.copyButtons) {
    if (btn) btn.addEventListener('click', copyInvite);
  }

  els.raceNetBtn.addEventListener('click', openNet);
  els.netClose.addEventListener('click', closeNet);
  els.netOverlay.addEventListener('click', (e) => {
    if (e.target === els.netOverlay) closeNet();
  });
  els.netScanBtn.addEventListener('click', () => {
    send({ t: 'netScan' });
  });
  els.netConnectForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const ip = els.netIpInput.value.trim();
    if (!ip) return;
    send({ t: 'netConnect', ip });
  });
  els.netTargetTab.addEventListener('click', () => {
    if (S.net.targetLogs) {
      S.netScope = 'target';
      renderNetPanel();
    }
  });
  const ownLogTab = els.netOverlay.querySelector('[data-scope="own"]');
  if (ownLogTab) {
    ownLogTab.addEventListener('click', () => {
      S.netScope = 'own';
      renderNetPanel();
    });
  }
  els.netClearLog.addEventListener('click', () => {
    send({ t: 'netLogDelete', scope: S.netScope, all: true });
  });

  els.filesBtn.addEventListener('click', () => {
    if (S.fs.open) closeFs();
    else openFs();
  });
  els.fsClose.addEventListener('click', closeFs);
  els.fsOverlay.addEventListener('click', (e) => {
    if (e.target === els.fsOverlay) closeFs();
  });
  els.fsDelete.addEventListener('click', () => {
    deleteFsEntry(selectedFsEntry());
  });

  els.hackForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitHackCommand(els.hackInput.value);
  });
  els.hackInput.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      hackTabComplete();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      hackHistory(e.key === 'ArrowUp' ? -1 : 1);
    }
  });

  /* =========================================================
   * 启动
   * ========================================================= */

  const savedName = storeGet('cr_name', '');
  if (savedName) {
    els.nameInput.value = savedName.slice(0, 12);
    els.nameCounter.textContent = els.nameInput.value.length + '/12';
  }

  buildLangOptions();
  updateInvite();
  connect();

  fetch(SERVER_BASE + '/api/info')
    .then((r) => r.json())
    .then((info) => {
      if (info && Array.isArray(info.langs) && info.langs.length) {
        S.langs = info.langs;
        buildLangOptions();
      }
      if (info && info.urls) {
        S.netInfo = S.netInfo || {};
        S.netInfo.urls = info.urls;
        S.netInfo.port = info.port;
        updateInvite();
      }
    })
    .catch(() => {});
})();

