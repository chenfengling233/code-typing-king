package com.coderush.dx;

import android.content.Context;
import android.content.SharedPreferences;

/** 轻量 UI 多语言：只翻译核心界面短语，动态游戏日志保持原样。 */
public final class I18n {
    public static final String[] CODES = {"zh-CN", "en", "ja", "ko", "es", "fr"};
    public static final String[] NAMES = {"简体中文", "English", "日本語", "한국어", "Español", "Français"};

    private static final String[] KEYS = {
        "代码打字王", "局域网代码打字竞速", "挑战模式", "挑战", "联机大厅", "设置", "界面语言",
        "无尽竞速", "限时竞速", "竞速人机", "AI 陪练", "Hacknet 攻防", "1v8 混战",
        "开始", "返回主页", "返回", "再来一局", "取消", "关闭", "确定", "保存",
        "手机打字槽", "打字槽（手机输入）", "终端输入槽（手机输入）", "TAB 补全",
        "上一条", "下一条", "执行", "分数", "玩家", "难度", "简单", "中等", "困难",
        "玩法说明", "本地音乐", "语言", "选择界面语言", "所有者模式", "辅助上传模式"
    };

    private static final String[] EN = {
        "Code Typing King", "LAN typing races", "Challenges", "Challenges", "Online lobby", "Settings", "UI language",
        "Endless", "Timed", "Race vs AI", "AI practice", "Hacknet battle", "1v8 melee",
        "Start", "Home", "Back", "Play again", "Cancel", "Close", "OK", "Save",
        "Mobile typing slot", "Typing slot (mobile)", "Terminal input (mobile)", "TAB complete",
        "Previous", "Next", "Run", "Score", "Player", "Difficulty", "Easy", "Medium", "Hard",
        "How to play", "Local music", "Language", "Choose UI language", "Owner mode", "Helper upload mode"
    };
    private static final String[] JA = {
        "コードタイピング王", "LAN タイピングレース", "チャレンジ", "チャレンジ", "オンラインロビー", "設定", "表示言語",
        "エンドレス", "タイム", "AI レース", "AI 練習", "Hacknet 攻防", "1v8 乱戦",
        "開始", "ホームへ", "戻る", "もう一局", "キャンセル", "閉じる", "OK", "保存",
        "モバイル入力欄", "入力スロット（モバイル）", "端末入力（モバイル）", "TAB 補完",
        "前へ", "次へ", "実行", "スコア", "プレイヤー", "難易度", "簡単", "普通", "難しい",
        "遊び方", "ローカル音楽", "言語", "表示言語を選択", "所有者モード", "補助アップロード"
    };
    private static final String[] KO = {
        "코드 타이핑 왕", "LAN 타자 경주", "챌린지", "챌린지", "온라인 로비", "설정", "UI 언어",
        "무한", "시간 제한", "AI 레이스", "AI 연습", "Hacknet 공방", "1v8 난전",
        "시작", "홈으로", "뒤로", "다시", "취소", "닫기", "확인", "저장",
        "모바일 입력칸", "입력 슬롯(모바일)", "터미널 입력(모바일)", "TAB 완성",
        "이전", "다음", "실행", "점수", "플레이어", "난이도", "쉬움", "보통", "어려움",
        "게임 방법", "로컬 음악", "언어", "UI 언어 선택", "소유자 모드", "보조 업로드"
    };
    private static final String[] ES = {
        "Code Typing King", "Carreras de mecanografía LAN", "Desafíos", "Desafíos", "Sala en línea", "Ajustes", "Idioma de la interfaz",
        "Infinito", "Contrarreloj", "Carrera vs IA", "Práctica con IA", "Batalla Hacknet", "1v8 melee",
        "Empezar", "Inicio", "Volver", "Otra vez", "Cancelar", "Cerrar", "Aceptar", "Guardar",
        "Campo móvil", "Campo de escritura (móvil)", "Terminal (móvil)", "TAB completar",
        "Anterior", "Siguiente", "Ejecutar", "Puntos", "Jugador", "Dificultad", "Fácil", "Medio", "Difícil",
        "Cómo jugar", "Música local", "Idioma", "Elegir idioma", "Modo propietario", "Modo ayuda"
    };
    private static final String[] FR = {
        "Code Typing King", "Courses de frappe LAN", "Défis", "Défis", "Salon en ligne", "Paramètres", "Langue de l’interface",
        "Sans fin", "Chrono", "Course vs IA", "Entraînement IA", "Bataille Hacknet", "Mêlée 1v8",
        "Commencer", "Accueil", "Retour", "Rejouer", "Annuler", "Fermer", "OK", "Enregistrer",
        "Champ mobile", "Champ de frappe (mobile)", "Terminal (mobile)", "TAB compléter",
        "Précédent", "Suivant", "Exécuter", "Score", "Joueur", "Difficulté", "Facile", "Moyen", "Difficile",
        "Comment jouer", "Musique locale", "Langue", "Choisir la langue", "Mode propriétaire", "Mode aide"
    };

    private static String lang = "zh-CN";
    private static boolean chosen = false;

    private I18n() {}

    public static void load(Context c) {
        SharedPreferences p = c.getSharedPreferences("coderush_native", Context.MODE_PRIVATE);
        lang = p.getString("ui_lang", "zh-CN");
        chosen = p.contains("ui_lang");
        if (!isValid(lang)) lang = "zh-CN";
    }

    public static boolean hasChoice() { return chosen; }
    public static String code() { return lang; }
    public static String name() {
        for (int i = 0; i < CODES.length; i++) if (CODES[i].equals(lang)) return NAMES[i];
        return NAMES[0];
    }

    public static void set(Context c, String code) {
        if (!isValid(code)) code = "en";
        lang = code;
        chosen = true;
        c.getSharedPreferences("coderush_native", Context.MODE_PRIVATE)
                .edit().putString("ui_lang", code).apply();
    }

    private static boolean isValid(String code) {
        for (String c : CODES) if (c.equals(code)) return true;
        return false;
    }

    public static String t(String zh) {
        if (lang.equals("zh-CN") || zh == null) return zh;
        int idx = -1;
        for (int i = 0; i < KEYS.length; i++) if (KEYS[i].equals(zh)) { idx = i; break; }
        if (idx < 0) return zh;
        String[] table = lang.equals("en") ? EN : lang.equals("ja") ? JA : lang.equals("ko") ? KO
                : lang.equals("es") ? ES : FR;
        return table[idx];
    }
}

