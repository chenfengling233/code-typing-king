package com.coderush.dx;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Bundle;
import android.text.Editable;
import android.text.Spannable;
import android.text.SpannableString;
import android.text.TextWatcher;
import android.text.style.BackgroundColorSpan;
import android.text.style.ForegroundColorSpan;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.ArrayAdapter;
import android.widget.TextView;
import android.widget.Toast;

import java.util.Random;

/**
 * 代码打字王 Android 原生版。
 * 不使用 WebView/浏览器框架；单机默认进入，联机是可选的独立 Activity。
 */
public class MainActivity extends Activity {
    private static final int MUSIC_PICK = 2001;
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

    private FrameLayout root;
    private SharedPreferences prefs;
    private boolean inGame = false;
    private MediaPlayer music;
    private String musicName = "";
    private String langPref = "mixed";
    private String diffPref = "medium";
    private String hintPref = "smart";

    private static final String[] SNIPPETS = {
        "const nums = [1, 2, 3, 4, 5];",
        "const doubled = nums.map(n => n * 2);",
        "let total = 0; for (const n of nums) total += n;",
        "SELECT name, score FROM players ORDER BY score DESC;",
        "def greet(name): return f'hello {name}'",
        "fn main() { println!(\"hello\"); }",
        "if (ready) { start(); } else { wait(); }",
        "console.log(doubled.join(', '));",
        "int main() { return 0; }",
        "document.querySelector('.panel').classList.add('on');"
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);
        hideSystemUi();
        prefs = getSharedPreferences("coderush_native", MODE_PRIVATE);
        langPref = prefs.getString("lang", "mixed");
        diffPref = prefs.getString("diff", "medium");
        hintPref = prefs.getString("hint", "smart");
        I18n.load(this);
        if (!I18n.hasChoice()) showLanguageDialog(true);
        else showHome();
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private Typeface bold() {
        return Typeface.create("sans-serif", Typeface.BOLD);
    }

    private Typeface mono() {
        return Typeface.create("monospace", Typeface.BOLD);
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private GradientDrawable bg(int color, int stroke, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        if (stroke != 0) d.setStroke(dp(1), stroke);
        return d;
    }

    private TextView text(String value, int size, int color) {
        TextView v = new TextView(this);
        v.setText(I18n.t(value));
        v.setTextSize(size);
        v.setTextColor(color);
        v.setTypeface(bold());
        v.setLineSpacing(0, 1.25f);
        return v;
    }

    private FrameLayout freshRoot() {
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        setContentView(root);
        return root;
    }

    private LinearLayout contentColumn(FrameLayout parent) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(dp(22), dp(24), dp(22), dp(110));
        scroll.addView(col);
        parent.addView(scroll, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        return col;
    }

    private LinearLayout card(String title, String sub, int accent, View.OnClickListener click) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(18), dp(16), dp(18), dp(16));
        box.setBackground(bg(PANEL, LINE, 14));
        box.setClickable(true);
        box.setFocusable(true);
        box.setOnClickListener(click);
        View bar = new View(this);
        bar.setBackgroundColor(accent);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        TextView t = text(title, 20, TEXT);
        row.addView(t, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        TextView arrow = text("›", 26, accent);
        row.addView(arrow);
        box.addView(row);
        TextView s = text(sub, 12, MUTED);
        s.setPadding(0, dp(7), 0, 0);
        box.addView(s);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(12);
        box.setLayoutParams(lp);
        return box;
    }

    private void showLanguageDialog(final boolean first) {
        new AlertDialog.Builder(this)
                .setTitle("选择界面语言")
                .setItems(I18n.NAMES, new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int which) {
                        I18n.set(MainActivity.this, I18n.CODES[which]);
                        showHome();
                    }
                })
                .setCancelable(!first)
                .show();
    }

    private void showHome() {
        inGame = false;
        FrameLayout r = freshRoot();
        LinearLayout col = contentColumn(r);
        TextView brand = text("代码打字王", 32, TEXT);
        col.addView(brand);
        TextView sub = text("Hacknet 联机 · 代码打字竞速 · 原生 Android", 13, CYAN);
        sub.setPadding(0, dp(7), 0, dp(22));
        col.addView(sub);
        TextView top = text("⚙  " + I18n.t("设置") + " · " + I18n.name(), 13, AMBER);
        top.setPadding(0, 0, 0, dp(12));
        top.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showSettings(); }
        });
        col.addView(top);
        TextView choose = text("选择模式", 18, TEXT);
        choose.setPadding(0, 0, 0, dp(12));
        col.addView(choose);

        col.addView(card("挑战模式",
                I18n.t("无尽竞速") + " / " + I18n.t("限时竞速") + " / " + I18n.t("竞速人机")
                        + " / " + I18n.t("AI 陪练") + " / " + I18n.t("Hacknet 攻防") + " / " + I18n.t("1v8 混战")
                        + " · " + settingSummary(), PINK,
                new View.OnClickListener() {
                    @Override public void onClick(View v) { showChallenges(); }
                }));
        col.addView(card("联机大厅", "可选 · 建议 WiFi · 可创建局域网房间", CYAN,
                new View.OnClickListener() {
                    @Override public void onClick(View v) { openOnline(); }
                }));
        col.addView(card("玩法说明 / 设置", "语言、难度、提示模式", AMBER,
                new View.OnClickListener() {
                    @Override public void onClick(View v) { showSettings(); }
                }));

        TextView footer = text("单机不需要服务器；联机只在点击「联机大厅」后连接。\n"
                + "当前：语言 " + langLabel() + " · 难度 " + diffLabel() + " · 提示 " + ("instant".equals(hintPref) ? "即时" : "智能")
                + "\n右上角按钮均可拖动，位置会保存。", 11, DIM);
        footer.setPadding(0, dp(12), 0, 0);
        col.addView(footer);

        addFab(r, "⚙", "settings", new View.OnClickListener() {
            @Override public void onClick(View v) { showSettings(); }
        });
        addFab(r, "联", "online", new View.OnClickListener() {
            @Override public void onClick(View v) { openOnline(); }
        });
        addFab(r, "♪", "music", new View.OnClickListener() {
            @Override public void onClick(View v) { toggleMusic(); }
        });
        addFab(r, "?", "help", new View.OnClickListener() {
            @Override public void onClick(View v) { showHelp(); }
        });
    }

    private void showChallenges() {
        FrameLayout r = freshRoot();
        LinearLayout col = contentColumn(r);
        TextView top = text("⚙  " + I18n.t("设置") + " · " + I18n.name(), 13, AMBER);
        top.setPadding(0, 0, 0, dp(12));
        top.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showSettings(); }
        });
        col.addView(top);
        TextView title = text("挑战模式", 24, TEXT);
        col.addView(title);
        TextView sub = text("竞速、AI、Hacknet 与混战都在这里", 12, CYAN);
        sub.setPadding(0, dp(5), 0, dp(12));
        col.addView(sub);
        col.addView(card("无尽竞速", "无总时长 · " + settingSummary(), CYAN, new View.OnClickListener() {
            @Override public void onClick(View v) { startSolo("endless"); }
        }));
        col.addView(card("限时竞速", "3 分钟 · 难度 " + diffLabel(), AMBER, new View.OnClickListener() {
            @Override public void onClick(View v) { startSolo("timed"); }
        }));
        col.addView(card("竞速人机", "1v1 大肥鱼 · 真人节奏/失误", PINK, new View.OnClickListener() {
            @Override public void onClick(View v) { startSolo("racebot"); }
        }));
        col.addView(card("AI 陪练", "大肥鱼 同步敲代码 · 不计胜负", LIME, new View.OnClickListener() {
            @Override public void onClick(View v) { startSolo("practice"); }
        }));
        col.addView(card("Hacknet 攻防", "scan · probe · analyze · solve · porthack · decypher", PINK,
                new View.OnClickListener() {
                    @Override public void onClick(View v) { startSolo("hack"); }
                }));
        col.addView(card("1v8 混战", "1–8 AI · 删除/锁定/报警", PINK, new View.OnClickListener() {
            @Override public void onClick(View v) { showMeleeSetup(); }
        }));
        TextView back = text("← 返回主页", 14, MUTED);
        back.setPadding(0, dp(14), 0, 0);
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showHome(); }
        });
        col.addView(back);
    }

    private void addFab(final FrameLayout parent, String label, final String key, View.OnClickListener click) {
        final TextView fab = new TextView(this);
        fab.setText(label);
        fab.setTextSize(17);
        fab.setTextColor(CYAN);
        fab.setGravity(Gravity.CENTER);
        fab.setTypeface(bold());
        fab.setBackground(bg(0xCC0A1220, CYAN, 22));
        fab.setClickable(true);
        final FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(dp(44), dp(44));
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        int w = getResources().getDisplayMetrics().widthPixels;
        int offsetY = 0;
        if ("online".equals(key)) offsetY = 52;
        else if ("music".equals(key)) offsetY = 104;
        else if ("help".equals(key)) offsetY = 156;
        int defaultX = w - dp(56);
        int defaultY = dp(12) + dp(offsetY);
        int savedX = prefs.getInt("fab_" + key + "_sx", defaultX);
        int savedY = prefs.getInt("fab_" + key + "_sy", defaultY);
        lp.leftMargin = clamp(savedX, 0, Math.max(0, w - dp(44)));
        lp.topMargin = Math.max(0, savedY);
        fab.setLayoutParams(lp);
        fab.setOnClickListener(click);
        fab.setOnTouchListener(new View.OnTouchListener() {
            float downX, downY;
            int startLeft, startTop;
            boolean moved;
            @Override public boolean onTouch(View v, MotionEvent e) {
                FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) v.getLayoutParams();
                if (e.getAction() == MotionEvent.ACTION_DOWN) {
                    downX = e.getRawX(); downY = e.getRawY();
                    startLeft = p.leftMargin; startTop = p.topMargin;
                    moved = false;
                    return true;
                }
                if (e.getAction() == MotionEvent.ACTION_MOVE) {
                    int dx = (int) (e.getRawX() - downX);
                    int dy = (int) (e.getRawY() - downY);
                    if (Math.abs(dx) > dp(4) || Math.abs(dy) > dp(4)) moved = true;
                    p.leftMargin = clamp(startLeft + dx, 0, parent.getWidth() - v.getWidth());
                    p.topMargin = clamp(startTop + dy, 0, parent.getHeight() - v.getHeight());
                    v.setLayoutParams(p);
                    return true;
                }
                if (e.getAction() == MotionEvent.ACTION_UP) {
                    prefs.edit()
                            .putInt("fab_" + key + "_sx", p.leftMargin)
                            .putInt("fab_" + key + "_sy", p.topMargin)
                            .apply();
                    if (!moved) v.performClick();
                    return true;
                }
                return false;
            }
        });
        parent.addView(fab);
    }

    private int getPref(String key, int fallback) { return prefs.getInt(key, fallback); }
    private int clamp(int v, int lo, int hi) { return Math.max(lo, Math.min(hi, v)); }

    private void startSolo(String mode) {
        Intent i = new Intent(this, SoloActivity.class);
        i.putExtra("mode", mode);
        i.putExtra("lang", langPref);
        i.putExtra("diff", diffPref);
        i.putExtra("hint", hintPref);
        startActivity(i);
    }

    private String diffLabel() {
        if ("easy".equals(diffPref)) return "简单";
        if ("hard".equals(diffPref)) return "困难";
        return "中等";
    }

    private String langLabel() {
        if ("js".equals(langPref)) return "JavaScript";
        if ("python".equals(langPref)) return "Python";
        if ("rust".equals(langPref)) return "Rust";
        if ("cpp".equals(langPref)) return "C++";
        if ("sql".equals(langPref)) return "SQL";
        if ("bash".equals(langPref)) return "Bash";
        if ("css".equals(langPref)) return "CSS";
        if ("html".equals(langPref)) return "HTML";
        return "混合";
    }

    private String settingSummary() {
        return langLabel() + " · " + diffLabel() + " · " + ("instant".equals(hintPref) ? "即时提示" : "智能提示");
    }

    private void showMeleeSetup() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(10), dp(20), dp(4));
        TextView countLabel = text("AI 数量", 12, MUTED);
        box.addView(countLabel);
        final Spinner count = new Spinner(this);
        count.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"1", "2", "3", "4", "5", "6", "7", "8"}));
        count.setSelection(7);
        box.addView(count);
        TextView factionLabel = text("单人混战固定不组阵营", 12, MUTED);
        factionLabel.setPadding(0, dp(10), 0, 0);
        box.addView(factionLabel);
        TextView note = text("混战为混战；AI 会删除文件，恢复锁定 2.5 秒。", 11, DIM);
        note.setPadding(0, dp(10), 0, 0);
        box.addView(note);
        new AlertDialog.Builder(this)
                .setTitle("1v8 混战设置")
                .setView(box)
                .setPositiveButton("开始混战", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        Intent i = new Intent(MainActivity.this, SoloActivity.class);
                        i.putExtra("mode", "melee");
                        i.putExtra("lang", "hacknet");
                        i.putExtra("diff", diffPref);
                        i.putExtra("hint", hintPref);
                        i.putExtra("bots", count.getSelectedItemPosition() + 1);
                        i.putExtra("factions", 0);
                        startActivity(i);
                    }
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void openOnline() {
        new AlertDialog.Builder(this)
                .setTitle("联机大厅")
                .setMessage("建议在 WiFi 环境下联机。\n\n"
                        + "流量环境不检测，但创建房间时请选择「流量（仅单人或 AI）」，"
                        + "该模式最多 1 名真人，无法创建 2 人及以上真人局。\n\n"
                        + "单机模式不需要网络。")
                .setPositiveButton("进入联机大厅", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        startActivity(new Intent(MainActivity.this, OnlineActivity.class));
                    }
                })
                .setNegativeButton("继续单机", null)
                .show();
    }

    private void showOffline() {
        inGame = true;
        FrameLayout r = freshRoot();
        LinearLayout col = contentColumn(r);
        final String code = SNIPPETS[new Random().nextInt(SNIPPETS.length)];
        final long started = System.currentTimeMillis();
        final boolean[] completed = {false};

        TextView title = text("单机竞速", 26, TEXT);
        col.addView(title);
        TextView meta = text("手机原生 · 无需联机 · 直接在下方打字槽输入", 12, CYAN);
        meta.setPadding(0, dp(6), 0, dp(16));
        col.addView(meta);

        final TextView codeView = text(code, 19, MUTED);
        codeView.setTypeface(mono());
        codeView.setPadding(dp(16), dp(16), dp(16), dp(16));
        codeView.setBackground(bg(PANEL, LINE, 12));
        col.addView(codeView);

        final TextView stat = text("0 / " + code.length() + " · WPM 0 · 准确率 100%", 12, DIM);
        stat.setPadding(0, dp(12), 0, dp(6));
        col.addView(stat);

        TextView slotLabel = text("打字槽（手机输入）", 12, CYAN);
        slotLabel.setPadding(0, dp(8), 0, dp(6));
        col.addView(slotLabel);

        final EditText input = new EditText(this);
        input.setTextSize(18);
        input.setTextColor(TEXT);
        input.setTypeface(mono());
        input.setHintTextColor(DIM);
        input.setHint("在这里输入上面的代码…");
        input.setSingleLine(true);
        input.setHorizontallyScrolling(true);
        input.setImeOptions(EditorInfo.IME_ACTION_DONE);
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                | android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        input.setBackground(bg(PANEL2, CYAN, 10));
        input.setPadding(dp(14), dp(12), dp(14), dp(12));
        col.addView(input, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(58)));

        TextView hint = text("如果输入法吞字符，请点击打字槽后使用系统键盘；本槽不使用网页输入框。", 10, DIM);
        hint.setPadding(0, dp(8), 0, 0);
        col.addView(hint);

        input.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void afterTextChanged(Editable s) {
                String typed = s.toString();
                int matched = 0;
                int errors = 0;
                while (matched < typed.length() && matched < code.length()
                        && typed.charAt(matched) == code.charAt(matched)) matched++;
                for (int i = 0; i < typed.length(); i++) {
                    if (i >= code.length() || typed.charAt(i) != code.charAt(i)) { errors++; break; }
                }
                SpannableString span = new SpannableString(code);
                if (matched > 0) span.setSpan(new ForegroundColorSpan(CYAN), 0, matched, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                if (matched < code.length()) {
                    span.setSpan(new BackgroundColorSpan(0x553FE0FF), matched, matched + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                }
                if (errors > 0 && matched < typed.length() && matched < code.length()) {
                    span.setSpan(new ForegroundColorSpan(PINK), matched, matched + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                }
                codeView.setText(span);
                long secs = Math.max(1, (System.currentTimeMillis() - started) / 1000);
                int wpm = (int) Math.round((matched / 5.0) / (secs / 60.0));
                int acc = typed.length() == 0 ? 100 : Math.max(0, (int) Math.round((typed.length() - errors) * 100.0 / typed.length()));
                stat.setText(matched + " / " + code.length() + " · WPM " + wpm + " · 准确率 " + acc + "%");
                if (!completed[0] && matched >= code.length() && code.length() > 0) {
                    completed[0] = true;
                    input.setEnabled(false);
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle("完成")
                            .setMessage("WPM " + wpm + " · 准确率 " + acc + "%\n用时 " + secs + " 秒")
                            .setPositiveButton("再来一段", new android.content.DialogInterface.OnClickListener() {
                                @Override public void onClick(android.content.DialogInterface d, int w) { showOffline(); }
                            })
                            .setNegativeButton("返回", new android.content.DialogInterface.OnClickListener() {
                                @Override public void onClick(android.content.DialogInterface d, int w) { showHome(); }
                            }).show();
                }
            }
        });

        LinearLayout actions = new LinearLayout(this);
        actions.setPadding(0, dp(14), 0, 0);
        TextView again = text("换一段", 13, AMBER);
        again.setPadding(dp(14), dp(10), dp(14), dp(10));
        again.setBackground(bg(PANEL2, LINE, 8));
        again.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showOffline(); }
        });
        TextView back = text("返回主页", 13, MUTED);
        back.setPadding(dp(14), dp(10), dp(14), dp(10));
        back.setBackground(bg(PANEL2, LINE, 8));
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showHome(); }
        });
        LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        alp.rightMargin = dp(10);
        actions.addView(again, alp);
        actions.addView(back);
        col.addView(actions);

        addFab(r, "⚙", "settings", new View.OnClickListener() {
            @Override public void onClick(View v) { showSettings(); }
        });
        addFab(r, "♪", "music", new View.OnClickListener() {
            @Override public void onClick(View v) { toggleMusic(); }
        });

        input.requestFocus();
        input.postDelayed(new Runnable() {
            @Override public void run() {
                InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(input, InputMethodManager.SHOW_IMPLICIT);
            }
        }, 300);
    }

    private void showHelp() {
        new AlertDialog.Builder(this)
                .setTitle("玩法说明")
                .setMessage("单机：无需服务器，直接在手机打字槽输入。\n\n"
                        + "竞速：无尽 / 限时 / 竞速人机 / AI 陪练，进入前可在设置选择语言和难度。\n\n"
                        + "Hacknet：scan → connect → probe → analyze ×6 → solve → 破解端口 → porthack → cat / decypher。\n\n"
                        + "1v8 混战：AI 删除数据、恢复锁定 2.5 秒、IP 报警。\n\n"
                        + "联机：可选独立模块，建议 WiFi；流量模式最多 1 名真人。\n\n"
                        + "右上角 ⚙ / 联 / ♪ / ? 均可拖动，位置会保存。")
                .setPositiveButton("知道了", null)
                .show();
    }

    private void showSettings() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(8), dp(20), dp(4));

        TextView uiLang = text("界面语言：" + I18n.name(), 12, CYAN);
        uiLang.setPadding(0, 0, 0, dp(8));
        uiLang.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showLanguageDialog(false); }
        });
        box.addView(uiLang);

        TextView langLabel = text("语言", 12, MUTED);
        box.addView(langLabel);
        final Spinner lang = new Spinner(this);
        final String[] langIds = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "css", "html"};
        final String[] langNames = {"混合", "JavaScript", "Python", "Rust", "C++", "SQL", "Bash", "CSS", "HTML"};
        lang.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_spinner_dropdown_item, langNames));
        for (int i = 0; i < langIds.length; i++) if (langIds[i].equals(langPref)) lang.setSelection(i);
        box.addView(lang);

        TextView diffLabel = text("难度", 12, MUTED);
        diffLabel.setPadding(0, dp(10), 0, 0);
        box.addView(diffLabel);
        final Spinner diff = new Spinner(this);
        final String[] diffIds = {"easy", "medium", "hard"};
        diff.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"简单", "中等", "困难"}));
        for (int i = 0; i < diffIds.length; i++) if (diffIds[i].equals(diffPref)) diff.setSelection(i);
        box.addView(diff);

        TextView hintLabel = text("打字提示", 12, MUTED);
        hintLabel.setPadding(0, dp(10), 0, 0);
        box.addView(hintLabel);
        final Spinner hint = new Spinner(this);
        final String[] hintIds = {"smart", "instant"};
        hint.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"智能提示", "即时纠错"}));
        for (int i = 0; i < hintIds.length; i++) if (hintIds[i].equals(hintPref)) hint.setSelection(i);
        box.addView(hint);

        TextView note = text("设置会保存；单机与联机创建房间都会使用当前语言/难度（Hacknet 固定）。", 11, DIM);
        note.setPadding(0, dp(10), 0, 0);
        box.addView(note);

        new AlertDialog.Builder(this)
                .setTitle("单机设置")
                .setView(box)
                .setPositiveButton("保存", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        langPref = langIds[lang.getSelectedItemPosition()];
                        diffPref = diffIds[diff.getSelectedItemPosition()];
                        hintPref = hintIds[hint.getSelectedItemPosition()];
                        prefs.edit().putString("lang", langPref).putString("diff", diffPref)
                                .putString("hint", hintPref).apply();
                        showHome();
                    }
                })
                .setNeutralButton("重置悬浮按钮", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        for (String key : new String[]{"settings", "online", "music", "help"}) {
                            prefs.edit().remove("fab_" + key + "_sx").remove("fab_" + key + "_sy").apply();
                        }
                        showHome();
                    }
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void toggleMusic() {
        if (music != null) {
            if (music.isPlaying()) {
                music.pause();
                toast("音乐已暂停");
            } else {
                music.start();
                toast("音乐继续：" + musicName);
            }
            return;
        }
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.setType("audio/*");
        i.addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(Intent.createChooser(i, "选择本地音乐"), MUSIC_PICK);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == MUSIC_PICK && resultCode == RESULT_OK && data != null && data.getData() != null) {
            Uri uri = data.getData();
            try {
                if (music != null) { music.release(); music = null; }
                music = MediaPlayer.create(this, uri);
                if (music != null) {
                    music.setLooping(true);
                    music.start();
                    musicName = "本地音乐";
                    toast("正在播放本地音乐");
                } else {
                    toast("无法播放该音频");
                }
            } catch (Exception e) {
                toast("音乐打开失败：" + e.getMessage());
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    @Override
    public void onBackPressed() {
        if (inGame) { showHome(); return; }
        super.onBackPressed();
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        if (music != null) { music.release(); music = null; }
        super.onDestroy();
    }
}
