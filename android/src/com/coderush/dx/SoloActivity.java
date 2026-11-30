package com.coderush.dx;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.Spannable;
import android.text.SpannableString;
import android.text.TextWatcher;
import android.text.style.BackgroundColorSpan;
import android.text.style.ForegroundColorSpan;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * 手机单机全部模式：竞速四模式 + Hacknet 攻防 + 1v8 混战。
 * 原生 View + 独立手机输入槽，不使用 WebView。
 */
public class SoloActivity extends Activity {
    private static final int BG = 0xFF05070D;
    private static final int PANEL = 0xFF0B1220;
    private static final int PANEL2 = 0xFF111A2A;
    private static final int LINE = 0xFF263A55;
    private static final int TEXT = 0xFFFFFFFF;
    private static final int MUTED = 0xFFCBD7E8;
    private static final int DIM = 0xFF93A8C4;
    private static final int CYAN = 0xFF3FE0FF;
    private static final int PINK = 0xFFFF5F8F;
    private static final int LIME = 0xFFB6FF5C;
    private static final int AMBER = 0xFFFFC857;

    private String mode = "endless";
    private String lang = "mixed";
    private String textLang = "mixed";
    private String diff = "medium";
    private String hintMode = "smart";
    private int botCount = 8;
    private int factions = 0;
    private boolean hackMode = false;

    private FrameLayout root;
    private LinearLayout column;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Random random = new Random();
    private boolean finished = false;

    // Race
    private String raceText = "";
    private TextView raceCode;
    private TextView raceStatus;
    private TextView raceTimer;
    private TextView raceAi;
    private TextView raceHint;
    private EditText raceInput;
    private long raceStarted;
    private int raceDuration;
    private double aiProgress;
    private double aiWpm;
    private long aiNextKeyAt;
    private double aiBaseDelay;
    private int aiMistakes;
    private boolean aiDone;
    private int errors;
    private long lastInputAt;
    private int wrongStreak;

    // Hacknet
    private String ip = "";
    private boolean connected;
    private boolean probed;
    private boolean fwSolved;
    private boolean access;
    private int fwAnalyze;
    private String fwPassword = "";
    private String decPassword = "ghost";
    private final List<int[]> ports = new ArrayList<>();
    private final Set<Integer> cracked = new HashSet<>();
    private final Set<String> downloaded = new HashSet<>();
    private boolean decrypted;
    private int score;
    private int botScore;
    private int bots = 1;
    private String alarm = "";
    private long lockUntil;
    private final String[] ownFiles = {"/flag.dat", "/accounts.txt", "/sys/config.sys", "/home/notes.txt"};
    private final Set<String> ownDeleted = new HashSet<>();
    private long hackStarted;
    private TextView hackLog;
    private TextView hackStatus;
    private TextView hackTimer;
    private EditText hackInput;
    private boolean hackEnded;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);
        hideSystemUi();
        if (getIntent() != null) {
            mode = getIntent().getStringExtra("mode");
            lang = getIntent().getStringExtra("lang");
            diff = getIntent().getStringExtra("diff");
            hintMode = getIntent().getStringExtra("hint");
            botCount = getIntent().getIntExtra("bots", 8);
            factions = getIntent().getIntExtra("factions", 0);
        }
        if (mode == null) mode = "endless";
        if (lang == null) lang = "mixed";
        if (diff == null) diff = "medium";
        if (hintMode == null) hintMode = "smart";
        hackMode = "hack".equals(mode) || "melee".equals(mode);
        if (hackMode) startHack();
        else startRace();
    }

    private int dp(int v) { return (int) (v * getResources().getDisplayMetrics().density + 0.5f); }
    private Typeface bold() { return Typeface.create("sans-serif", Typeface.BOLD); }
    private Typeface mono() { return Typeface.create("monospace", Typeface.BOLD); }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private GradientDrawable bg(int color, int stroke, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        if (stroke != 0) d.setStroke(dp(1), stroke);
        return d;
    }

    private TextView text(String s, int size, int color) {
        TextView v = new TextView(this);
        v.setText(I18n.t(s));
        v.setTextSize(size);
        v.setTextColor(color);
        v.setTypeface(bold());
        v.setLineSpacing(0, 1.22f);
        return v;
    }

    private void screen() {
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        setContentView(root);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(20), dp(20), dp(20), dp(28));
        scroll.addView(column);
        root.addView(scroll, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private void header(String title, String sub) {
        TextView t = text(title, 24, TEXT);
        column.addView(t);
        TextView s = text(sub, 11, CYAN);
        s.setPadding(0, dp(5), 0, dp(10));
        column.addView(s);
    }

    private String diffLabel() {
        if ("easy".equals(diff)) return "简单";
        if ("hard".equals(diff)) return "困难";
        return "中等";
    }

    private String detectLang(String text) {
        String low = text.toLowerCase();
        if (low.contains("select ") || low.contains("update ")) return "sql";
        if (low.contains("#include")) return "cpp";
        if (low.contains("fn main") || low.contains("let mut")) return "rust";
        if (low.contains("def ") || low.contains("print(")) return "python";
        if (low.contains("<!doctype") || low.contains("<html")) return "html";
        if (low.contains("set -euo") || low.contains("npm ") || low.contains("rsync ")) return "bash";
        if (low.contains("const ") || low.contains("console.") || low.contains("require(")) return "js";
        if (low.contains("display: flex") || low.contains("border-radius") || low.contains("background:")) return "css";
        return "mixed";
    }

    private String langLabel() {
        String source = "mixed".equals(lang) ? textLang : lang;
        if ("js".equals(source)) return "JavaScript";
        if ("python".equals(source)) return "Python";
        if ("rust".equals(source)) return "Rust";
        if ("cpp".equals(source)) return "C++";
        if ("sql".equals(source)) return "SQL";
        if ("bash".equals(source)) return "Bash";
        if ("css".equals(source)) return "CSS";
        if ("html".equals(source)) return "HTML";
        return "混合";
    }

    private String[] snippets() {
        if ("js".equals(lang)) return new String[]{
            "const nums = [1, 2, 3, 4, 5];",
            "const doubled = nums.map(n => n * 2);",
            "console.log(doubled.join(', '));"
        };
        if ("python".equals(lang)) return new String[]{
            "def greet(name): return f'hello {name}'",
            "total = 0; for n in range(10): total += n",
            "print(greet('ada'))"
        };
        if ("rust".equals(lang)) return new String[]{
            "fn main() { println!(\"hello\"); }",
            "let mut total = 0; for n in 1..=10 { total += n; }",
            "fn find(x: i32) -> bool { x > 0 }"
        };
        if ("cpp".equals(lang)) return new String[]{
            "int main() { return 0; }",
            "#include <iostream>",
            "for (int i = 0; i < 10; i++) { sum += i; }"
        };
        if ("sql".equals(lang)) return new String[]{
            "SELECT name, score FROM players ORDER BY score DESC;",
            "SELECT COUNT(*) FROM matches WHERE score > 100;",
            "UPDATE players SET score = score + 1 WHERE id = 1;"
        };
        if ("bash".equals(lang)) return new String[]{
            "set -euo pipefail; npm ci; npm run build",
            "for f in *.js; do echo \"$f\"; done",
            "rsync -avz ./dist/ user@server:/var/www/app/"
        };
        if ("css".equals(lang)) return new String[]{
            ".panel { display: flex; gap: 12px; padding: 16px; }",
            ".card { border-radius: 12px; background: #0b1220; }",
            "body { color: #fff; font-weight: 700; }"
        };
        if ("html".equals(lang)) return new String[]{
            "<!doctype html><html lang=\"zh-CN\"><body>Code</body></html>",
            "<h1>代码打字王</h1><p>type fast</p>",
            "<meta name=\"viewport\" content=\"width=device-width\">"
        };
        return new String[]{
            "const nums = [1, 2, 3, 4, 5];",
            "SELECT name, score FROM players ORDER BY score DESC;",
            "def greet(name): return f'hello {name}'",
            "fn main() { println!(\"hello\"); }",
            "int main() { return 0; }"
        };
    }

    private int aiWpm() {
        if ("easy".equals(diff)) return 35;
        if ("hard".equals(diff)) return 75;
        return 55;
    }

    // ------------------------------------------------------------ race
    private void startRace() {
        finishTimers();
        screen();
        finished = false;
        errors = 0;
        wrongStreak = 0;
        aiProgress = 0;
        aiMistakes = 0;
        aiDone = false;
        aiWpm = ("practice".equals(mode) || "racebot".equals(mode)) ? aiWpm() : 0;
        aiBaseDelay = aiWpm > 0 ? 60000.0 / (aiWpm * 5.0) : 0;
        aiNextKeyAt = raceStarted + 250 + random.nextInt(700);
        String[] generated = RaceGenerator.generate(lang, diff);
        raceText = generated[1];
        textLang = generated[2];
        raceDuration = ("timed".equals(mode) || "racebot".equals(mode)) ? 180000 : 0;
        raceStarted = System.currentTimeMillis();
        lastInputAt = raceStarted;

        String title = "endless".equals(mode) ? "无尽竞速"
                : "timed".equals(mode) ? "限时竞速"
                : "racebot".equals(mode) ? "竞速人机" : "AI 陪练";
        header(title, "手机原生 · " + langLabel() + " · 难度 " + diffLabel()
                + ("instant".equals(hintMode) ? " · 即时提示" : " · 智能提示"));

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        raceTimer = text("00:00", 18, TEXT);
        raceStatus = text("0 / " + raceText.length() + " · WPM 0", 11, DIM);
        raceStatus.setGravity(Gravity.RIGHT);
        top.addView(raceTimer, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        top.addView(raceStatus, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 2));
        column.addView(top);

        raceAi = text(aiWpm > 0 ? "大肥鱼 " + (int) aiWpm + " WPM · 0%" : "", 10, PINK);
        raceAi.setPadding(0, dp(4), 0, dp(8));
        column.addView(raceAi);

        raceCode = text(raceText, 18, MUTED);
        raceCode.setTypeface(mono());
        raceCode.setPadding(dp(14), dp(14), dp(14), dp(14));
        ScrollView codeScroll = new ScrollView(this);
        codeScroll.setBackground(bg(PANEL, LINE, 10));
        codeScroll.addView(raceCode);
        fingerScroll(codeScroll);
        LinearLayout.LayoutParams cslp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(190));
        column.addView(codeScroll, cslp);

        TextView label = text("打字槽（手机输入）", 12, CYAN);
        label.setPadding(0, dp(10), 0, dp(5));
        column.addView(label);
        raceInput = codeInputSlot("在这里输入上面的代码…");
        column.addView(raceInput, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(76)));
        TextView enterHint = text("打字槽 · Enter / 回车 = 换行", 10, AMBER);
        enterHint.setPadding(dp(2), dp(4), 0, dp(2));
        column.addView(enterHint);
        raceHint = text("下一键：" + display(raceText.charAt(0)), 11, DIM);
        raceHint.setPadding(0, dp(7), 0, 0);
        column.addView(raceHint);

        raceInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void afterTextChanged(Editable s) { onRaceInput(s.toString()); }
        });

        Button back = button("返回主页", PANEL2, MUTED);
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { finish(); }
        });
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(42));
        blp.topMargin = dp(12);
        column.addView(back, blp);

        raceInput.requestFocus();
        raceInput.postDelayed(new Runnable() {
            @Override public void run() {
                InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(raceInput, InputMethodManager.SHOW_IMPLICIT);
            }
        }, 250);
        handler.post(tickRace);
    }

    private final Runnable tickRace = new Runnable() {
        @Override public void run() {
            if (finished || hackMode) return;
            long now = System.currentTimeMillis();
            long elapsed = now - raceStarted;
            if (raceDuration > 0) {
                long left = Math.max(0, raceDuration - elapsed);
                raceTimer.setText(String.format("%02d:%02d", left / 60000, (left / 1000) % 60));
                if (left <= 0) { finishRace("时间到", false); return; }
            } else {
                raceTimer.setText("∞");
            }
            if (aiWpm > 0 && !aiDone) {
                double typoChance = "easy".equals(diff) ? 0.14
                        : "hard".equals(diff) ? 0.05 : 0.09;
                int guard = 0;
                while (now >= aiNextKeyAt && aiProgress < raceText.length() && guard++ < 20) {
                    if (random.nextDouble() < typoChance && aiProgress >= 3) {
                        aiMistakes++;
                        aiProgress = Math.max(0, aiProgress - 1);
                        aiNextKeyAt = now + 180 + random.nextInt(420);
                        break;
                    }
                    int idx = (int) aiProgress;
                    char c = idx < raceText.length() ? raceText.charAt(idx) : ' ';
                    aiProgress = Math.min(raceText.length(), aiProgress + 1);
                    double delay = aiBaseDelay * (0.60 + random.nextDouble() * 1.05);
                    if (c == ' ' || c == ';' || c == ',' || c == '{' || c == '}'
                            || c == '(' || c == ')' || c == '=') {
                        delay += 70 + random.nextInt(240);
                    }
                    if (random.nextDouble() < 0.05) delay += 250 + random.nextInt(700);
                    aiNextKeyAt = now + (long) delay;
                }
                if (aiProgress >= raceText.length()) {
                    if ("racebot".equals(mode) || "practice".equals(mode)) {
                        finishRace("大肥鱼", false);
                        return;
                    }
                    aiDone = true;
                }
            }
            if (aiWpm > 0) {
                double mins = Math.max(0.01, (now - raceStarted) / 60000.0);
                int live = (int) Math.round((aiProgress / 5.0) / mins);
                raceAi.setText("大肥鱼 ~" + (int) aiWpm + " WPM · " + live + " · "
                        + (int) Math.min(100, aiProgress * 100 / raceText.length()) + "%"
                        + (aiMistakes > 0 ? " · 失误 " + aiMistakes : ""));
            }
            if ("smart".equals(hintMode) && !hackMode && now - lastInputAt >= 6000
                    && raceInput != null && raceInput.getText().length() < raceText.length()) {
                raceHint.setText("卡住了？目标键：" + display(raceText.charAt(raceInput.getText().length()))
                        + " · " + keyHelp(raceText.charAt(raceInput.getText().length())));
            }
            handler.postDelayed(this, 120);
        }
    };

    private void onRaceInput(String typed) {
        if (finished || raceText.length() == 0) return;
        if (typed.length() > raceText.length()) typed = typed.substring(0, raceText.length());
        int matched = 0;
        while (matched < typed.length() && typed.charAt(matched) == raceText.charAt(matched)) matched++;
        int firstBad = -1;
        for (int i = 0; i < typed.length(); i++) {
            if (i >= raceText.length() || typed.charAt(i) != raceText.charAt(i)) { firstBad = i; break; }
        }
        if (firstBad >= 0) {
            errors++;
            wrongStreak++;
            if ("instant".equals(hintMode) || wrongStreak >= 2) {
                raceHint.setText("按错：" + display(typed.charAt(firstBad)) + " · 应为："
                        + display(raceText.charAt(firstBad)) + " · " + keyHelp(raceText.charAt(firstBad)));
            }
        } else {
            wrongStreak = 0;
        }
        lastInputAt = System.currentTimeMillis();
        SpannableString span = new SpannableString(raceText);
        if (matched > 0) span.setSpan(new ForegroundColorSpan(CYAN), 0, matched, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (matched < raceText.length()) {
            span.setSpan(new BackgroundColorSpan(0x553FE0FF), matched, matched + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        raceCode.setText(span);
        long secs = Math.max(1, (System.currentTimeMillis() - raceStarted) / 1000);
        int wpm = (int) Math.round((matched / 5.0) / (secs / 60.0));
        int acc = typed.length() == 0 ? 100 : Math.max(0, (int) Math.round((typed.length() - errors) * 100.0 / typed.length()));
        raceStatus.setText(matched + " / " + raceText.length() + " · WPM " + wpm + " · " + acc + "%");
        if (matched < raceText.length()) {
            raceHint.setText("下一键：" + display(raceText.charAt(matched)) + " · " + keyHelp(raceText.charAt(matched)));
        }
        if (matched >= raceText.length()) finishRace("你", true);
    }

    private void finishRace(String winner, boolean human) {
        if (finished) return;
        finished = true;
        handler.removeCallbacks(tickRace);
        if (raceInput != null) raceInput.setEnabled(false);
        long secs = Math.max(1, (System.currentTimeMillis() - raceStarted) / 1000);
        int wpm = (int) Math.round((raceText.length() / 5.0) / (secs / 60.0));
        boolean practice = "practice".equals(mode);
        String title = practice ? "练习完成" : human ? "完成" : "本局结束";
        String message = practice
                ? (human ? "你完成了本段代码" : "大肥鱼完成了本段代码")
                : (human ? "你完成了本段代码" : winner + " 获胜");
        new AlertDialog.Builder(this)
                .setTitle(title)
                .setMessage(message + "\nWPM " + wpm + " · 用时 " + secs + " 秒")
                .setPositiveButton("再来一局", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { startRace(); }
                })
                .setNegativeButton("返回主页", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { finish(); }
                }).show();
    }

    // ------------------------------------------------------------ hacknet
    private void fingerScroll(final ScrollView sv) {
        sv.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, android.view.MotionEvent e) {
                if (e.getAction() == android.view.MotionEvent.ACTION_DOWN) {
                    v.getParent().requestDisallowInterceptTouchEvent(true);
                } else if (e.getAction() == android.view.MotionEvent.ACTION_UP
                        || e.getAction() == android.view.MotionEvent.ACTION_CANCEL) {
                    v.getParent().requestDisallowInterceptTouchEvent(false);
                } else {
                    v.getParent().requestDisallowInterceptTouchEvent(true);
                }
                return false;
            }
        });
    }

    private boolean isLogAtBottom() {
        if (hackLogScroll == null || hackLogScroll.getChildCount() == 0) return true;
        View child = hackLogScroll.getChildAt(0);
        return hackLogScroll.getScrollY() + hackLogScroll.getHeight()
                >= child.getBottom() - dp(8);
    }

    private void startHack() {
        finishTimers();
        screen();
        hackEnded = false;
        hackHistory.clear();
        hackHistoryIndex = -1;
        hackHistoryDraft = "";
        logAutoScroll = true;
        score = 0;
        botScore = 0;
        bots = "melee".equals(mode) ? Math.max(1, Math.min(8, botCount)) : 1;
        ip = "10.13." + (20 + random.nextInt(200)) + "." + (2 + random.nextInt(200));
        fwPassword = randomPassword();
        fwSolved = false;
        fwAnalyze = 0;
        probed = false;
        access = false;
        connected = false;
        cracked.clear();
        downloaded.clear();
        ownDeleted.clear();
        alarm = "";
        lockUntil = 0;
        hackStarted = System.currentTimeMillis();
        botNextAt = hackStarted + 2200 + random.nextInt(2600);
        botMistakes = 0;
        ports.clear();
        portLabels.clear();
        portTools.clear();
        portNumbers.clear();
        addPort(21, "FTP", "ftpcrack"); addPort(80, "HTTP", "httpcrack");
        addPort(445, "SMB", "smbcrack"); addPort(6379, "Redis", "rediscrack");

        header("melee".equals(mode) ? "1v8 混战 · 混战" : "Hacknet 攻防",
                "手机原生 · 难度 " + diffLabel() + ("melee".equals(mode)
                        ? " · AI x" + bots + " · 阵营 " + (factions == 0 ? "无" : factions) : " · 1v1 AI"));

        hackTimer = text("03:00", 18, TEXT);
        hackStatus = text("SCORE 0 · BOT 0", 12, CYAN);
        hackStatus.setPadding(0, dp(4), 0, dp(8));
        column.addView(hackTimer);
        column.addView(hackStatus);
        if ("melee".equals(mode)) {
            TextView warn = text("AI 会删除你的文件；恢复锁定 2.5 秒；IP 追踪报警。", 10, PINK);
            warn.setPadding(0, dp(4), 0, dp(8));
            column.addView(warn);
        }

        hackLog = text("", 11, MUTED);
        hackLog.setTypeface(mono());
        hackLog.setPadding(dp(12), dp(10), dp(12), dp(10));
        hackLogScroll = new ScrollView(this);
        hackLogScroll.setBackground(bg(PANEL, LINE, 10));
        hackLogScroll.addView(hackLog);
        fingerScroll(hackLogScroll);
        hackLogScroll.setOnScrollChangeListener(new View.OnScrollChangeListener() {
            @Override public void onScrollChange(View v, int sx, int sy, int osx, int osy) {
                logAutoScroll = isLogAtBottom();
            }
        });
        column.addView(hackLogScroll, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(250)));
        log("HACKNET REMOTE SHELL // " + ("melee".equals(mode) ? "混战" : "攻防"));
        log("输入 help 查看指令。scan → connect → probe → analyze ×6 → solve");

        TextView label = text("终端输入槽（手机输入）", 12, CYAN);
        label.setPadding(0, dp(10), 0, dp(5));
        column.addView(label);
        hackInput = inputSlot("输入命令，例如 scan");
        hackInput.setImeOptions(EditorInfo.IME_ACTION_SEND);
        column.addView(hackInput, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(54)));
        hackInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, android.view.KeyEvent event) {
                submitHack();
                return true;
            }
        });
        Button send = button("执行", PANEL2, CYAN);
        send.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { submitHack(); }
        });
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(46));
        slp.topMargin = dp(8);
        column.addView(send, slp);
        Button tab = button("TAB 补全", PANEL2, AMBER);
        tab.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                hackTabComplete();
                if (hackInput != null) {
                    hackInput.requestFocus();
                    InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                    if (imm != null) imm.showSoftInput(hackInput, InputMethodManager.SHOW_IMPLICIT);
                }
            }
        });
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(42));
        tlp.topMargin = dp(6);
        column.addView(tab, tlp);
        LinearLayout histRow = new LinearLayout(this);
        histRow.setOrientation(LinearLayout.HORIZONTAL);
        Button prev = button("↑ 上一条", PANEL2, MUTED);
        Button next = button("↓ 下一条", PANEL2, MUTED);
        prev.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { hackHistoryStep(-1); }
        });
        next.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { hackHistoryStep(1); }
        });
        LinearLayout.LayoutParams h1 = new LinearLayout.LayoutParams(0, dp(42), 1);
        h1.rightMargin = dp(4);
        LinearLayout.LayoutParams h2 = new LinearLayout.LayoutParams(0, dp(42), 1);
        h2.leftMargin = dp(4);
        histRow.addView(prev, h1);
        histRow.addView(next, h2);
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        hlp.topMargin = dp(6);
        column.addView(histRow, hlp);
        Button back = button("返回主页", PANEL2, MUTED);
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { finish(); }
        });
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(42));
        blp.topMargin = dp(8);
        column.addView(back, blp);

        hackInput.requestFocus();
        hackInput.postDelayed(new Runnable() {
            @Override public void run() {
                InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(hackInput, InputMethodManager.SHOW_IMPLICIT);
            }
        }, 250);
        handler.post(tickHack);
    }

    private void addPort(int port, String label, String tool) {
        ports.add(new int[]{port, label.hashCode(), tool.hashCode()});
        // Store labels/tools separately to keep arrays simple.
        portLabels.add(label);
        portTools.add(tool);
        portNumbers.add(port);
    }

    private final List<String> portLabels = new ArrayList<>();
    private final List<String> portTools = new ArrayList<>();
    private final List<Integer> portNumbers = new ArrayList<>();

    private final Runnable tickHack = new Runnable() {
        @Override public void run() {
            if (hackEnded || !hackMode) return;
            long elapsed = System.currentTimeMillis() - hackStarted;
            long left = Math.max(0, 180000 - elapsed);
            hackTimer.setText(String.format("%02d:%02d", left / 60000, (left / 1000) % 60));
            if (left <= 0) { endHack("时间到"); return; }
            long now = System.currentTimeMillis();
            if (now >= botNextAt) {
                double typo = "easy".equals(diff) ? 0.18 : "hard".equals(diff) ? 0.07 : 0.12;
                if (random.nextDouble() < typo) {
                    botMistakes++;
                    alarm = "大肥鱼 输错指令，正在重试";
                    log("!! 大肥鱼 输入错误，命令重试中…");
                    botNextAt = now + 1600 + random.nextInt(2600);
                } else {
                    int gain = (5 + random.nextInt(20))
                            * ("easy".equals(diff) ? 1 : "hard".equals(diff) ? 2 : 1);
                    botScore += gain;
                    botNextAt = now + 3400 + random.nextInt(4200);
                    if ("melee".equals(mode) && random.nextBoolean()) {
                        List<String> remain = new ArrayList<String>();
                        for (String f : ownFiles) if (!ownDeleted.contains(f)) remain.add(f);
                        if (!remain.isEmpty()) {
                            String f = remain.get(random.nextInt(remain.size()));
                            ownDeleted.add(f);
                            lockUntil = now + 2500;
                            alarm = "大肥鱼-" + (1 + random.nextInt(bots)) + " 删除 " + f;
                            log("!! " + alarm + "；恢复锁定 2.5 秒");
                        }
                    }
                }
                refreshHackStatus();
            }
            if (lockUntil > 0 && System.currentTimeMillis() < lockUntil) {
                hackInput.setEnabled(false);
            } else if (hackInput != null) {
                hackInput.setEnabled(true);
                lockUntil = 0;
            }
            handler.postDelayed(this, 400);
        }
    };
    private long botNextAt;
    private int botMistakes;
    private ScrollView hackLogScroll;
    private boolean logAutoScroll = true;
    private final List<String> hackHistory = new ArrayList<>();
    private int hackHistoryIndex = -1;
    private String hackHistoryDraft = "";

    private void hackTabComplete() {
        if (hackInput == null) return;
        String value = hackInput.getText().toString();
        int pos = hackInput.getSelectionEnd();
        if (pos < 0) pos = value.length();
        if (pos > value.length()) pos = value.length();
        String before = value.substring(0, pos);
        String after = value.substring(pos);
        String trimmed = before.trim();
        if (trimmed.length() == 0) return;
        String[] tokens = trimmed.split("\\s+");
        String prefix;
        List<String> candidates;
        if (tokens.length == 1 && !before.endsWith(" ")) {
            prefix = tokens[0];
            candidates = Arrays.asList("scan", "connect", "probe", "analyze", "solve",
                    "porthack", "cat", "decypher", "download", "rm", "dc", "help",
                    "ftpcrack", "httpcrack", "smbcrack", "rediscrack", "clear");
        } else if (tokens.length == 2 && tokens[0].equals("connect") && !before.endsWith(" ")) {
            prefix = tokens[1];
            candidates = Arrays.asList(ip);
        } else if (tokens.length == 2 && !before.endsWith(" ")
                && (tokens[0].equals("download") || tokens[0].equals("rm")
                || tokens[0].equals("cat") || tokens[0].equals("decypher"))) {
            prefix = tokens[1];
            candidates = Arrays.asList("/home/notes.txt", "/home/secret.dec", "/flag.dat",
                    "/accounts.txt", "/sys/config.sys", "/home");
        } else {
            return;
        }
        String completed = commonPrefix(candidates, prefix);
        if (completed == null || completed.length() <= prefix.length()) return;
        int start = before.length() - prefix.length();
        String next = value.substring(0, start) + completed + after;
        hackInput.setText(next);
        hackInput.setSelection(start + completed.length());
    }

    private String commonPrefix(List<String> candidates, String prefix) {
        String common = null;
        for (String c : candidates) {
            if (c == null || !c.startsWith(prefix)) continue;
            if (common == null) common = c;
            else {
                int i = 0;
                while (i < common.length() && i < c.length() && common.charAt(i) == c.charAt(i)) i++;
                common = common.substring(0, i);
            }
        }
        return common;
    }

    private void hackHistoryStep(int delta) {
        if (hackInput == null || hackHistory.isEmpty()) return;
        if (delta < 0) {
            if (hackHistoryIndex == -1) {
                hackHistoryDraft = hackInput.getText().toString();
                hackHistoryIndex = hackHistory.size();
            }
            hackHistoryIndex = Math.max(0, hackHistoryIndex - 1);
            hackInput.setText(hackHistory.get(hackHistoryIndex));
        } else {
            if (hackHistoryIndex == -1) return;
            hackHistoryIndex++;
            if (hackHistoryIndex >= hackHistory.size()) {
                hackHistoryIndex = -1;
                hackInput.setText(hackHistoryDraft);
            } else {
                hackInput.setText(hackHistory.get(hackHistoryIndex));
            }
        }
        int end = hackInput.getText().length();
        hackInput.setSelection(end);
        hackInput.requestFocus();
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (imm != null) imm.showSoftInput(hackInput, InputMethodManager.SHOW_IMPLICIT);
    }

    private void submitHack() {
        if (hackInput == null || hackEnded) return;
        if (lockUntil > System.currentTimeMillis()) { log("输入锁定中，等待文件恢复"); return; }
        String cmd = hackInput.getText().toString().trim();
        hackInput.setText("");
        if (cmd.length() == 0) return;
        if (hackHistory.isEmpty() || !hackHistory.get(hackHistory.size() - 1).equals(cmd)) {
            hackHistory.add(cmd);
            if (hackHistory.size() > 40) hackHistory.remove(0);
        }
        hackHistoryIndex = -1;
        hackHistoryDraft = "";
        log("> " + cmd);
        executeHack(cmd);
        refreshHackStatus();
    }

    private void executeHack(String raw) {
        String cmd = raw.trim();
        String low = cmd.toLowerCase();
        String[] token = cmd.split("\\s+");
        if ("help".equals(low)) {
            log("scan / connect <ip> / probe / analyze");
            log("solve <密码> / porthack");
            log("破解必须带端口号：ftpcrack 21 / httpcrack 80 / smbcrack 445 / rediscrack 6379");
            log("porthack / cat /home/notes.txt / decypher /home/secret.dec ghost");
            log("download <file|*> / rm <file|*> / dc / clear");
            return;
        }
        if ("clear".equals(low)) { hackLog.setText(""); return; }
        if ("scan".equals(low)) { log("发现节点 大肥鱼 " + ip); return; }
        if (low.startsWith("connect")) {
            String arg = cmd.substring(7).trim();
            if (!arg.equals(ip)) log("IP 不存在：" + arg);
            else { connected = true; log("已接入 大肥鱼 " + ip); }
            return;
        }
        if ("probe".equals(low)) {
            if (!connected) { log("先 connect"); return; }
            probed = true;
            StringBuilder sb = new StringBuilder("开放端口：");
            for (int i = 0; i < portNumbers.size(); i++) sb.append(portNumbers.get(i)).append("/").append(portLabels.get(i)).append(" ");
            log(sb.toString());
            log(fwSolved ? "防火墙：已关闭" : "防火墙：启用（analyze ×6 → solve）");
            return;
        }
        if ("analyze".equals(low)) {
            if (!connected || !probed) { log("先 connect 并 probe"); return; }
            if (fwSolved) { log("防火墙已关闭"); return; }
            fwAnalyze++;
            StringBuilder sb = new StringBuilder("analyze ").append(fwAnalyze).append("/6 [");
            for (int i = 0; i < 6; i++) sb.append(i < fwAnalyze ? fwPassword.charAt(i) : '_');
            sb.append("]");
            log(sb.toString());
            if (fwAnalyze >= 6) log("密码解析完成：" + fwPassword);
            return;
        }
        if (low.startsWith("solve")) {
            String arg = cmd.substring(5).trim();
            if (!connected || !probed) { log("先 connect 并 probe"); return; }
            if (fwSolved) { log("防火墙已关闭"); return; }
            if (!arg.equalsIgnoreCase(fwPassword)) { log("solve 失败：密码不正确"); return; }
            fwSolved = true;
            log("solve 成功：防火墙已瘫痪");
            return;
        }
        if ("porthack".equals(low)) {
            if (!connected) { log("没有目标"); return; }
            if (!fwSolved) { log("防火墙仍启用：先 analyze ×6 → solve"); return; }
            if (cracked.size() < portNumbers.size()) { log("仍有端口未破解"); return; }
            if (access) { log("已取得访问权"); return; }
            access = true;
            score += 25;
            log("Porthack 成功，文件系统开放 +25");
            return;
        }
        for (int i = 0; i < portTools.size(); i++) {
            String tool = portTools.get(i);
            if (low.equals(tool) || low.startsWith(tool + " ")) {
                if (!connected || !probed) { log("先 connect 并 probe"); return; }
                int p = portNumbers.get(i);
                if (token.length < 2) {
                    log("用法：" + tool + " <端口号>，例如 " + tool + " " + p);
                    return;
                }
                int entered;
                try {
                    entered = Integer.parseInt(token[1]);
                } catch (Exception e) {
                    log("端口号无效：" + token[1] + "，请输入数字");
                    return;
                }
                if (entered != p) {
                    log("端口 " + entered + " 与 " + portLabels.get(i) + " 工具不匹配，"
                            + portLabels.get(i) + " 使用 " + p);
                    return;
                }
                if (cracked.contains(p)) { log(p + " 已破解"); return; }
                cracked.add(p);
                score += 10;
                log(p + "/" + portLabels.get(i) + " 破解成功 +10");
                return;
            }
        }
        if ("cat /home/notes.txt".equals(low)) {
            if (!access) { log("需要 porthack"); return; }
            log("运维备注：DEC 密码 = " + decPassword);
            return;
        }
        if (low.startsWith("decypher")) {
            if (!access) { log("需要 porthack"); return; }
            String[] b = cmd.split("\\s+");
            if (b.length < 3) { log("用法：decypher /home/secret.dec ghost"); return; }
            if (!b[1].equals("/home/secret.dec")) { log("该文件不需要 DEC 解密"); return; }
            if (!b[2].equals(decPassword)) { log("decypher 失败：密码不正确"); return; }
            decrypted = true;
            log("decypher 成功：/home/secret.dec 已解密，可 download");
            return;
        }
        if (low.startsWith("download")) {
            if (!access) { log("需要 porthack"); return; }
            String arg = cmd.substring(8).trim();
            if (arg.equals("*") || arg.equals("/home/secret.dec")) {
                if (!decrypted) { log("secret.dec 已加密，先 decypher"); return; }
                if (downloaded.contains("/home/secret.dec")) { log("已下载"); return; }
                downloaded.add("/home/secret.dec");
                score += 40;
                log("下载 /home/secret.dec +40");
            } else {
                if (downloaded.contains(arg)) { log("已下载"); return; }
                downloaded.add(arg);
                score += 10;
                log("下载 " + arg + " +10");
            }
            return;
        }
        if (low.startsWith("rm")) {
            if (!access) { log("需要 porthack"); return; }
            score += 15;
            log("删除目标文件 +15；日志已清空");
            return;
        }
        if ("dc".equals(low) || "disconnect".equals(low)) {
            connected = false;
            probed = false;
            access = false;
            cracked.clear();
            fwSolved = false;
            fwAnalyze = 0;
            fwPassword = randomPassword();
            log("已断开。端口与防火墙已重置。");
            return;
        }
        log("未知指令，输入 help");
    }

    private void refreshHackStatus() {
        if (hackStatus == null) return;
        hackStatus.setText("SCORE " + score + " · BOT " + botScore
                + (botMistakes > 0 ? " · AI失误 " + botMistakes : "")
                + " · " + (fwSolved ? "FW DOWN" : "FW " + fwAnalyze + "/6")
                + (lockUntil > System.currentTimeMillis() ? " · LOCK" : "")
                + (alarm.length() > 0 ? "\nIP " + alarm : ""));
    }

    private void log(String line) {
        if (hackLog == null) return;
        String old = hackLog.getText().toString();
        String[] lines = old.split("\n");
        StringBuilder sb = new StringBuilder();
        int start = Math.max(0, lines.length - 14);
        for (int i = start; i < lines.length; i++) sb.append(lines[i]).append("\n");
        sb.append(line).append("\n");
        hackLog.setText(sb.toString());
        if (hackLogScroll != null && logAutoScroll) {
            hackLogScroll.post(new Runnable() {
                @Override public void run() { hackLogScroll.fullScroll(View.FOCUS_DOWN); }
            });
        }
        refreshHackStatus();
    }

    private void endHack(String reason) {
        if (hackEnded) return;
        hackEnded = true;
        handler.removeCallbacks(tickHack);
        if (hackInput != null) hackInput.setEnabled(false);
        new AlertDialog.Builder(this)
                .setTitle("Hacknet 结束")
                .setMessage(reason + "\n\n你的分数：" + score + "\nAI 分数：" + botScore
                        + (score >= botScore ? "\n\n你赢了" : "\n\nAI 赢了"))
                .setPositiveButton("再来一局", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        portLabels.clear(); portTools.clear(); portNumbers.clear();
                        startHack();
                    }
                })
                .setNegativeButton("返回主页", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { finish(); }
                }).show();
    }

    private String randomPassword() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) sb.append(chars.charAt(random.nextInt(chars.length())));
        return sb.toString();
    }

    // ------------------------------------------------------------ ui helpers
    private EditText codeInputSlot(String hint) {
        EditText input = new EditText(this);
        input.setTextSize(18);
        input.setTextColor(TEXT);
        input.setTypeface(mono());
        input.setHint(hint);
        input.setHintTextColor(DIM);
        input.setSingleLine(false);
        input.setHorizontallyScrolling(false);
        input.setMinLines(2);
        input.setMaxLines(4);
        input.setGravity(android.view.Gravity.TOP | android.view.Gravity.START);
        input.setImeOptions(EditorInfo.IME_ACTION_NONE);
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                | android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        input.setBackground(bg(PANEL2, CYAN, 10));
        input.setPadding(dp(12), dp(10), dp(12), dp(10));
        input.setVisibility(android.view.View.VISIBLE);
        return input;
    }

    private EditText inputSlot(String hint) {
        EditText input = new EditText(this);
        input.setTextSize(18);
        input.setTextColor(TEXT);
        input.setTypeface(mono());
        input.setHint(hint);
        input.setHintTextColor(DIM);
        input.setSingleLine(true);
        input.setHorizontallyScrolling(true);
        input.setImeOptions(EditorInfo.IME_ACTION_DONE);
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                | android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        input.setBackground(bg(PANEL2, CYAN, 10));
        input.setPadding(dp(12), dp(10), dp(12), dp(10));
        return input;
    }

    private Button button(String label, int bg, int fg) {
        Button b = new Button(this);
        b.setText(I18n.t(label));
        b.setTypeface(bold());
        b.setTextColor(fg);
        b.setBackground(bg(bg, LINE, 8));
        return b;
    }

    private String display(char c) {
        if (c == '\n') return "Enter";
        if (c == ' ') return "Space";
        return String.valueOf(c);
    }

    private String keyHelp(char c) {
        if (c == '\n') return "回车换行";
        if (c == ' ') return "空格";
        if (Character.isUpperCase(c)) return "Shift + " + Character.toLowerCase(c);
        return "直接按 " + c;
    }

    private void finishTimers() {
        handler.removeCallbacksAndMessages(null);
    }

    @Override
    public void onBackPressed() {
        finish();
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        finishTimers();
        super.onDestroy();
    }
}
