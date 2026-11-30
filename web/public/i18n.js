/* 轻量 UI 多语言：静态界面按原始中文短语替换，动态内容不强行翻译。 */
(function () {
  'use strict';

  const LANGS = [
    ['zh-CN', '简体中文'],
    ['en', 'English'],
    ['ja', '日本語'],
    ['ko', '한국어'],
    ['es', 'Español'],
    ['fr', 'Français'],
  ];

  const P = {
    '代码打字王': { en: 'Code Typing King', ja: 'コードタイピング王', ko: '코드 타이핑 왕', es: 'Code Typing King', fr: 'Code Typing King' },
    '局域网代码打字竞速': { en: 'LAN typing races', ja: 'LAN タイピングレース', ko: 'LAN 타자 경주', es: 'Carreras de mecanografía LAN', fr: 'Courses de frappe en LAN' },
    '单机': { en: 'Solo', ja: 'ソロ', ko: '싱글', es: 'Individual', fr: 'Solo' },
    '挑战': { en: 'Challenges', ja: 'チャレンジ', ko: '챌린지', es: 'Desafíos', fr: 'Défis' },
    '挑战模式': { en: 'Challenges', ja: 'チャレンジ', ko: '챌린지', es: 'Desafíos', fr: 'Défis' },
    '联机': { en: 'Online', ja: 'オンライン', ko: '온라인', es: 'En línea', fr: 'En ligne' },
    '联机大厅': { en: 'Online lobby', ja: 'オンラインロビー', ko: '온라인 로비', es: 'Sala en línea', fr: 'Salon en ligne' },
    '设置': { en: 'Settings', ja: '設定', ko: '설정', es: 'Ajustes', fr: 'Paramètres' },
    '语言': { en: 'Language', ja: '言語', ko: '언어', es: 'Idioma', fr: 'Langue' },
    '界面语言': { en: 'UI language', ja: '表示言語', ko: 'UI 언어', es: 'Idioma de la interfaz', fr: 'Langue de l’interface' },
    '选择语言': { en: 'Choose language', ja: '言語を選択', ko: '언어 선택', es: 'Elegir idioma', fr: 'Choisir la langue' },
    '自动检测': { en: 'Auto detect', ja: '自動検出', ko: '자동 감지', es: 'Detección automática', fr: 'Détection automatique' },
    '玩法说明': { en: 'How to play', ja: '遊び方', ko: '게임 방법', es: 'Cómo jugar', fr: 'Comment jouer' },
    '本地音乐': { en: 'Local music', ja: 'ローカル音楽', ko: '로컬 음악', es: 'Música local', fr: 'Musique locale' },
    '文件系统': { en: 'Filesystem', ja: 'ファイル', ko: '파일 시스템', es: 'Sistema de archivos', fr: 'Système de fichiers' },
    '开始': { en: 'Start', ja: '開始', ko: '시작', es: 'Empezar', fr: 'Commencer' },
    '返回': { en: 'Back', ja: '戻る', ko: '뒤로', es: 'Volver', fr: 'Retour' },
    '返回主页': { en: 'Home', ja: 'ホームへ', ko: '홈으로', es: 'Inicio', fr: 'Accueil' },
    '加入': { en: 'Join', ja: '参加', ko: '참가', es: 'Unirse', fr: 'Rejoindre' },
    '创建': { en: 'Create', ja: '作成', ko: '만들기', es: 'Crear', fr: 'Créer' },
    '创建房间': { en: 'Create room', ja: 'ルーム作成', ko: '방 만들기', es: 'Crear sala', fr: 'Créer un salon' },
    '房间': { en: 'Room', ja: 'ルーム', ko: '방', es: 'Sala', fr: 'Salon' },
    '模式': { en: 'Mode', ja: 'モード', ko: '모드', es: 'Modo', fr: 'Mode' },
    '难度': { en: 'Difficulty', ja: '難易度', ko: '난이도', es: 'Dificultad', fr: 'Difficulté' },
    '提示': { en: 'Hints', ja: 'ヒント', ko: '힌트', es: 'Pistas', fr: 'Indices' },
    '无尽': { en: 'Endless', ja: 'エンドレス', ko: '무한', es: 'Infinito', fr: 'Sans fin' },
    '限时': { en: 'Timed', ja: 'タイム', ko: '시간 제한', es: 'Contrarreloj', fr: 'Chrono' },
    '竞速人机': { en: 'Race vs AI', ja: 'AI レース', ko: 'AI 레이스', es: 'Carrera vs IA', fr: 'Course vs IA' },
    'AI 陪练': { en: 'AI practice', ja: 'AI 練習', ko: 'AI 연습', es: 'Práctica con IA', fr: 'Entraînement IA' },
    'Hacknet 攻防': { en: 'Hacknet battle', ja: 'Hacknet 攻防', ko: 'Hacknet 공방', es: 'Batalla Hacknet', fr: 'Bataille Hacknet' },
    '1v8 混战': { en: '1v8 melee', ja: '1v8 乱戦', ko: '1v8 난전', es: '1v8 melee', fr: 'Mêlée 1v8' },
    '玩家': { en: 'Player', ja: 'プレイヤー', ko: '플레이어', es: 'Jugador', fr: 'Joueur' },
    '分数': { en: 'Score', ja: 'スコア', ko: '점수', es: 'Puntos', fr: 'Score' },
    '完成': { en: 'Done', ja: '完了', ko: '완료', es: 'Hecho', fr: 'Terminé' },
    '再来一局': { en: 'Play again', ja: 'もう一局', ko: '다시', es: 'Otra vez', fr: 'Rejouer' },
    '关闭': { en: 'Close', ja: '閉じる', ko: '닫기', es: 'Cerrar', fr: 'Fermer' },
    '取消': { en: 'Cancel', ja: 'キャンセル', ko: '취소', es: 'Cancelar', fr: 'Annuler' },
    '确定': { en: 'OK', ja: 'OK', ko: '확인', es: 'Aceptar', fr: 'OK' },
    '保存': { en: 'Save', ja: '保存', ko: '저장', es: 'Guardar', fr: 'Enregistrer' },
    '执行': { en: 'Run', ja: '実行', ko: '실행', es: 'Ejecutar', fr: 'Exécuter' },
    '打字槽（手机输入）': { en: 'Typing slot (mobile)', ja: '入力スロット（モバイル）', ko: '입력 슬롯(모바일)', es: 'Campo de escritura (móvil)', fr: 'Champ de frappe (mobile)' },
    '手机打字槽': { en: 'Mobile typing slot', ja: 'モバイル入力欄', ko: '모바일 입력칸', es: 'Campo móvil', fr: 'Champ mobile' },
    '上一条': { en: 'Previous', ja: '前へ', ko: '이전', es: 'Anterior', fr: 'Précédent' },
    '下一条': { en: 'Next', ja: '次へ', ko: '다음', es: 'Siguiente', fr: 'Suivant' },
    '返主页': { en: 'Home', ja: 'ホーム', ko: '홈', es: 'Inicio', fr: 'Accueil' },
  };

  const SKIP = new Set(['SCRIPT', 'STYLE', 'PRE', 'CODE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'KBD']);
  const SKIP_SEL = '.code-target,.hack-output,.hack-log,.results-table,.typing-aid,.log';

  function detect() {
    const n = String(navigator.language || navigator.userLanguage || 'en').toLowerCase();
    if (n.startsWith('zh')) return 'zh-CN';
    if (n.startsWith('ja')) return 'ja';
    if (n.startsWith('ko')) return 'ko';
    if (n.startsWith('es')) return 'es';
    if (n.startsWith('fr')) return 'fr';
    return 'en';
  }

  function translateText(orig, lang) {
    if (lang === 'zh-CN') return orig;
    const row = P[orig];
    return (row && (row[lang] || row.en)) || orig;
  }

  function shouldSkip(el) {
    if (!el) return true;
    if (SKIP.has(el.nodeName)) return true;
    try { return Boolean(el.closest && el.closest(SKIP_SEL)); } catch (_) { return true; }
  }

  function apply(root) {
    const lang = I18n.lang;
    const walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parent = node.parentElement;
      if (!parent || shouldSkip(parent)) continue;
      if (!node.__i18nOrig) node.__i18nOrig = node.nodeValue;
      const raw = node.__i18nOrig;
      const key = String(raw || '').trim();
      if (!key || key.length > 40) continue;
      const translated = translateText(key, lang);
      if (translated === key) continue;
      const lead = raw.match(/^\s*/)[0];
      const tail = raw.match(/\s*$/)[0];
      node.nodeValue = lead + translated + tail;
    }
    document.querySelectorAll('[placeholder],[title],[aria-label]').forEach((el) => {
      for (const attr of ['placeholder', 'title', 'aria-label']) {
        const val = el.getAttribute(attr);
        if (!val || val.length > 60) continue;
        if (!el.__i18nAttrs) el.__i18nAttrs = {};
        if (el.__i18nAttrs[attr] === undefined) el.__i18nAttrs[attr] = val;
        const orig = el.__i18nAttrs[attr];
        const translated = translateText(orig.trim(), lang);
        if (translated !== orig.trim()) el.setAttribute(attr, translated);
      }
    });
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }

  function close() {
    const m = document.getElementById('langModal');
    if (m) m.remove();
  }

  function storedLang() {
    try { return localStorage.getItem('cr_ui_lang'); } catch (_) { return null; }
  }
  function saveLang(code) {
    try { localStorage.setItem('cr_ui_lang', code); } catch (_) {}
  }
  function clearLang() {
    try { localStorage.removeItem('cr_ui_lang'); } catch (_) {}
  }

  function open(force) {
    close();
    const modal = document.createElement('div');
    modal.id = 'langModal';
    modal.className = 'lang-modal';
    const card = document.createElement('div');
    card.className = 'lang-card';
    const title = document.createElement('h3');
    title.textContent = I18n.lang === 'zh-CN' ? '选择界面语言' : 'Choose UI language';
    const sub = document.createElement('p');
    sub.textContent = I18n.lang === 'zh-CN' ? '选择后立即应用，并保存在本机。' : 'Applied immediately and saved on this device.';
    const list = document.createElement('div');
    list.className = 'lang-list';
    for (const [code, name] of LANGS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lang-item' + (I18n.lang === code ? ' active' : '');
      b.textContent = name;
      b.addEventListener('click', () => I18n.setLang(code));
      list.append(b);
    }
    card.append(title, sub, list);
    if (!force) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'btn tiny';
      closeBtn.textContent = I18n.lang === 'zh-CN' ? '关闭' : 'Close';
      closeBtn.addEventListener('click', close);
      card.append(closeBtn);
    }
    modal.addEventListener('click', (e) => { if (e.target === modal && !force) close(); });
    modal.append(card);
    document.body.append(modal);
    if (force) clearLang();
  }

  const I18n = {
    LANGS,
    lang: 'zh-CN',
    t(zh) { return translateText(zh, this.lang); },
    apply,
    open,
    detect,
    setLang(code) {
      if (!LANGS.some((x) => x[0] === code)) code = 'en';
      this.lang = code;
      saveLang(code);
      document.querySelectorAll('#langModal').forEach((x) => x.remove());
      apply(document.body);
      window.dispatchEvent(new CustomEvent('cr-lang', { detail: code }));
    },
    boot() {
      const stored = storedLang();
      const single = Boolean(window.__SINGLE_FILE__);
      if (stored) {
        this.lang = stored;
        apply(document.body);
      } else if (single) {
        open(true);
      } else {
        this.lang = detect();
        saveLang(this.lang);
        apply(document.body);
      }
      const top = document.querySelector('.top-actions');
      if (top && !document.getElementById('langBtn')) {
        const btn = document.createElement('button');
        btn.id = 'langBtn';
        btn.className = 'icon-btn';
        btn.type = 'button';
        btn.textContent = '🌐';
        btn.title = '语言 / Language';
        btn.setAttribute('aria-label', '语言 / Language');
        btn.addEventListener('click', () => open(false));
        top.prepend(btn);
      }
    },
  };

  window.I18n = I18n;
  document.addEventListener('DOMContentLoaded', () => I18n.boot());
  const observer = new MutationObserver((mutations) => {
    if (!window.I18n) return;
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1) I18n.apply(n);
      }
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
