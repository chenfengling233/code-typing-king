package com.coderush.dx;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.Spannable;
import android.text.SpannableString;
import android.text.TextWatcher;
import android.text.style.BackgroundColorSpan;
import android.text.style.ForegroundColorSpan;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.ArrayAdapter;
import android.widget.TextView;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;

/**
 * 可选的联机互动模块。原生 TCP + Android View，不使用 WebView。
 * 连接桌面版 lobby_server.py（3211）。
 */
public class OnlineActivity extends Activity {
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
    private LinearLayout column;
    private LinearLayout roomsBox;
    private TextView status;
    private EditText ipInput;
    private EditText nameInput;

    private Socket socket;
    private LocalLobbyServer localServer;
    private BufferedWriter writer;
    private Thread reader;
    private volatile boolean connected;
    private int myId;
    private int roomId;
    private int roomHostId;
    private String roomStatus = "idle";
    private String roomName = "";
    private String roomMode = "endless";
    private String roomLang = "mixed";
    private boolean practice;
    private final List<String[]> players = new ArrayList<>();
    private final List<String> pendingLobbyLines = new ArrayList<>();
    private String playerName = "手机玩家";
    private String host = "192.168.3.64";
    private TextView roomPlayers;
    private Button startButton;
    private Button restartButton;

    private String raceText = "";
    private EditText raceInput;
    private TextView raceCode;
    private TextView raceStatus;
    private long raceStart;
    private boolean raceDone;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);
        hideSystemUi();
        showConnect();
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
        return v;
    }

    private void startScreen() {
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        setContentView(root);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(22), dp(24), dp(22), dp(30));
        scroll.addView(column);
        root.addView(scroll, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private void showConnect() {
        startScreen();
        TextView title = text("联机互动模块", 27, TEXT);
        column.addView(title);
        TextView sub = text("可选功能 · 不连接服务器也能玩单机\n可连接电脑，也可点「本机开房」独立创建局域网房间", 12, CYAN);
        sub.setPadding(0, dp(7), 0, dp(18));
        column.addView(sub);

        TextView ipLabel = text("主机 IP", 12, MUTED);
        column.addView(ipLabel);
        ipInput = new EditText(this);
        ipInput.setText(host);
        ipInput.setTextSize(16);
        ipInput.setSingleLine(true);
        ipInput.setTextColor(TEXT);
        ipInput.setBackground(bg(PANEL2, LINE, 8));
        ipInput.setPadding(dp(12), dp(8), dp(12), dp(8));
        column.addView(ipInput, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(50)));

        TextView nameLabel = text("玩家代号", 12, MUTED);
        nameLabel.setPadding(0, dp(12), 0, 0);
        column.addView(nameLabel);
        nameInput = new EditText(this);
        nameInput.setText(playerName);
        nameInput.setTextSize(16);
        nameInput.setSingleLine(true);
        nameInput.setTextColor(TEXT);
        nameInput.setBackground(bg(PANEL2, LINE, 8));
        nameInput.setPadding(dp(12), dp(8), dp(12), dp(8));
        column.addView(nameInput, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(50)));

        Button connect = new Button(this);
        connect.setText(I18n.t("连接大厅"));
        connect.setTextSize(15);
        connect.setTypeface(bold());
        connect.setTextColor(0xFF041018);
        connect.setBackground(bg(CYAN, CYAN, 10));
        connect.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                host = ipInput.getText().toString().trim();
                playerName = nameInput.getText().toString().trim();
                if (playerName.length() == 0) playerName = "手机玩家";
                connect();
            }
        });
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(52));
        clp.topMargin = dp(18);
        column.addView(connect, clp);

        Button localHost = new Button(this);
        localHost.setText(I18n.t("本机开房（局域网）"));
        localHost.setTextSize(14);
        localHost.setTypeface(bold());
        localHost.setTextColor(0xFF041018);
        localHost.setBackground(bg(LIME, LIME, 10));
        localHost.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                startLocalHost();
            }
        });
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(50));
        hlp.topMargin = dp(10);
        column.addView(localHost, hlp);

        Button back = new Button(this);
        back.setText(I18n.t("返回"));
        back.setTextSize(13);
        back.setTypeface(bold());
        back.setTextColor(MUTED);
        back.setBackground(bg(PANEL2, LINE, 8));
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { finish(); }
        });
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(46));
        blp.topMargin = dp(10);
        column.addView(back, blp);

        status = text("未连接。可返回主页直接单机。", 11, DIM);
        status.setPadding(0, dp(14), 0, 0);
        column.addView(status);
    }

    private void startLocalHost() {
        final String entered = nameInput != null ? nameInput.getText().toString().trim() : "";
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    if (localServer == null || !localServer.isRunning()) {
                        localServer = new LocalLobbyServer(new LocalLobbyServer.Listener() {
                            @Override public void onInfo(final String text) {
                                runOnUiThread(new Runnable() {
                                    @Override public void run() {
                                        if (status != null) status.setText(text);
                                    }
                                });
                            }
                        });
                        localServer.start();
                    }
                    host = "127.0.0.1";
                    playerName = entered.length() == 0 ? "手机玩家" : entered;
                    runOnUiThread(new Runnable() {
                        @Override public void run() { connect(); }
                    });
                } catch (final Exception e) {
                    runOnUiThread(new Runnable() {
                        @Override public void run() { toast("本机开房失败：端口 3211 可能被占用"); }
                    });
                }
            }
        }, "local-lobby-start").start();
    }

    private void connect() {
        status.setText("正在连接 " + host + ":3211 …");
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    socket = new Socket(host, 3211);
                    socket.setTcpNoDelay(true);
                    writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), "UTF-8"));
                    connected = true;
                    send("HELLO|" + b64(playerName));
                    reader = new Thread(new Runnable() {
                        @Override public void run() { readLoop(); }
                    });
                    reader.setDaemon(true);
                    reader.start();
                    runOnUiThread(new Runnable() {
                        @Override public void run() { showLobby(); }
                    });
                } catch (Exception e) {
                    runOnUiThread(new Runnable() {
                        @Override public void run() {
                            status.setText("连接失败：" + e.getMessage());
                            toast("连接失败，请检查 IP / 3211 端口");
                        }
                    });
                }
            }
        }).start();
    }

    private void readLoop() {
        try {
            BufferedReader r = new BufferedReader(new InputStreamReader(socket.getInputStream(), "UTF-8"));
            String line;
            while ((line = r.readLine()) != null) {
                final String value = line;
                runOnUiThread(new Runnable() {
                    @Override public void run() { onLine(value); }
                });
            }
        } catch (Exception ignored) {
        }
        connected = false;
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (status != null) status.setText("联机已断开。可返回单机继续。");
            }
        });
    }

    private void onLine(String line) {
        String[] p = line.split("\\|", -1);
        if (p.length == 0) return;
        String t = p[0];
        if (("ROOM".equals(t) || "ROOMLIST".equals(t)) && roomsBox == null) {
            pendingLobbyLines.add(line);
            return;
        }
        if ("WELCOME".equals(t)) {
            if (p.length >= 2) myId = parseInt(p[1]);
        } else if ("ROOMLIST".equals(t)) {
            if (roomsBox != null) roomsBox.removeAllViews();
        } else if ("ROOM".equals(t)) {
            addRoom(p);
        } else if ("JOINED".equals(t)) {
            roomId = p.length >= 2 ? parseInt(p[1]) : 0;
        } else if ("ROOMSTATE".equals(t)) {
            onRoomState(p);
        } else if ("LEFT".equals(t)) {
            roomId = 0;
            showLobby();
        } else if ("RACE_START".equals(t)) {
            onRaceStart(p);
        } else if ("RACE_PLAYERS".equals(t)) {
            onRacePlayers(p);
        } else if ("RACE_END".equals(t)) {
            onRaceEnd(p);
        } else if ("ERROR".equals(t)) {
            toast(p.length >= 2 ? unb64(p[1]) : "联机错误");
        } else if ("VOTES".equals(t)) {
            if (status != null) status.setText("重开投票 " + (p.length > 1 ? p[1] : ""));
        }
    }

    private void showLobby() {
        startScreen();
        TextView title = text("联机大厅", 26, TEXT);
        column.addView(title);
        status = text("已连接 · " + playerName, 12, LIME);
        status.setPadding(0, dp(6), 0, dp(12));
        column.addView(status);

        roomsBox = new LinearLayout(this);
        roomsBox.setOrientation(LinearLayout.VERTICAL);
        column.addView(roomsBox);
        for (String pending : pendingLobbyLines) onLine(pending);
        pendingLobbyLines.clear();

        TextView createTitle = text("创建房间", 16, CYAN);
        createTitle.setPadding(0, dp(16), 0, dp(6));
        column.addView(createTitle);

        final Spinner mode = new Spinner(this);
        ArrayAdapter<String> ma = new ArrayAdapter<String>(this,
                android.R.layout.simple_spinner_dropdown_item,
                new String[]{"无尽竞速", "限时竞速", "竞速人机"});
        mode.setAdapter(ma);
        column.addView(mode);

        final Spinner lang = new Spinner(this);
        ArrayAdapter<String> la = new ArrayAdapter<String>(this,
                android.R.layout.simple_spinner_dropdown_item,
                new String[]{"混合", "JavaScript", "Python", "Rust", "C++", "SQL", "Bash", "CSS", "HTML"});
        lang.setAdapter(la);
        column.addView(lang);

        final CheckBox practiceBox = new CheckBox(this);
        practiceBox.setText("AI 陪练（仅无尽）");
        practiceBox.setTextColor(MUTED);
        practiceBox.setTypeface(bold());
        column.addView(practiceBox);

        TextView netLabel = text("网络环境（不自动检测）", 12, CYAN);
        netLabel.setPadding(0, dp(8), 0, dp(4));
        column.addView(netLabel);
        final Spinner netMode = new Spinner(this);
        netMode.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"WiFi 局域网（最多 8 名真人）", "流量（仅单人 / AI）"}));
        column.addView(netMode);
        TextView netTip = text("建议 WiFi。流量模式创建的房间最多 1 名真人，不会检测网络类型。", 10, AMBER);
        netTip.setPadding(0, dp(5), 0, 0);
        column.addView(netTip);

        Button create = new Button(this);
        create.setText(I18n.t("创建房间"));
        create.setTypeface(bold());
        create.setTextColor(0xFF041018);
        create.setBackground(bg(CYAN, CYAN, 10));
        create.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                String[] mids = {"endless", "timed", "racebot"};
                String[] lids = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "css", "html"};
                int mi = Math.max(0, Math.min(2, mode.getSelectedItemPosition()));
                int li = Math.max(0, Math.min(8, lang.getSelectedItemPosition()));
                send("CREATE|" + b64(playerName + " 的房间") + "|" + mids[mi] + "|" + lids[li] + "|"
                        + (practiceBox.isChecked() && mi == 0 ? "1" : "0") + "|"
                        + (netMode.getSelectedItemPosition() == 1 ? "1" : "8"));
            }
        });
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(48));
        clp.topMargin = dp(8);
        column.addView(create, clp);

        Button leave = new Button(this);
        leave.setText(I18n.t("返回主页"));
        leave.setTypeface(bold());
        leave.setTextColor(MUTED);
        leave.setBackground(bg(PANEL2, LINE, 8));
        leave.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { closeAndFinish(); }
        });
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(44));
        llp.topMargin = dp(12);
        column.addView(leave, llp);
    }

    private void addRoom(String[] p) {
        if (roomsBox == null || p.length < 9) return;
        final int id = parseInt(p[1]);
        String name = unb64(p[2]);
        String mode = p[3];
        String lang = p[4];
        String st = p[5];
        String count = p[6];
        String max = p[7];
        TextView row = text(name + "\n" + mode + " · " + lang + " · " + count + "/" + max + " · "
                + ("idle".equals(st) ? "加入" : "游戏中"), 13, "idle".equals(st) ? MUTED : AMBER);
        row.setPadding(dp(14), dp(10), dp(14), dp(10));
        row.setBackground(bg(PANEL2, LINE, 8));
        row.setClickable(true);
        row.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { send("JOIN|" + id); }
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(8);
        roomsBox.addView(row, lp);
    }

    private void onRoomState(String[] p) {
        if (p.length < 9) return;
        roomId = parseInt(p[1]);
        roomName = unb64(p[2]);
        roomMode = p[3];
        roomLang = p[4];
        practice = "1".equals(p[5]);
        roomStatus = p[6];
        roomHostId = parseInt(p[7]);
        players.clear();
        if (p[8].length() > 0) {
            for (String item : p[8].split(";")) {
                String[] q = item.split(":", -1);
                if (q.length >= 3) players.add(new String[]{q[0], unb64(q[1]), q[2]});
            }
        }
        showRoom();
    }

    private void showRoom() {
        startScreen();
        TextView title = text(roomName, 25, TEXT);
        column.addView(title);
        TextView meta = text(roomMode + " · " + roomLang + (practice ? " · AI陪练" : "")
                + "\n状态 " + roomStatus + " · 房主 " + roomHostId, 12, CYAN);
        meta.setPadding(0, dp(6), 0, dp(14));
        column.addView(meta);

        roomPlayers = text("", 14, MUTED);
        roomPlayers.setPadding(dp(12), dp(12), dp(12), dp(12));
        roomPlayers.setBackground(bg(PANEL, LINE, 10));
        column.addView(roomPlayers);
        StringBuilder sb = new StringBuilder();
        for (String[] p : players) {
            sb.append(p[1]).append("  ").append("1".equals(p[2]) ? "房主" : "").append("\n");
        }
        roomPlayers.setText(sb.toString());

        startButton = new Button(this);
        startButton.setText(I18n.t("开始"));
        startButton.setTypeface(bold());
        startButton.setTextColor(0xFF041018);
        startButton.setBackground(bg(LIME, LIME, 10));
        startButton.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { send("START"); }
        });
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(50));
        slp.topMargin = dp(14);
        column.addView(startButton, slp);

        restartButton = new Button(this);
        restartButton.setText("准备重开");
        restartButton.setTypeface(bold());
        restartButton.setTextColor(MUTED);
        restartButton.setBackground(bg(PANEL2, LINE, 8));
        restartButton.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { send("RESTART"); }
        });
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(44));
        rlp.topMargin = dp(8);
        column.addView(restartButton, rlp);

        Button leave = new Button(this);
        leave.setText(I18n.t("返回"));
        leave.setTypeface(bold());
        leave.setTextColor(MUTED);
        leave.setBackground(bg(PANEL2, LINE, 8));
        leave.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { send("LEAVE"); roomId = 0; showLobby(); }
        });
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(44));
        llp.topMargin = dp(8);
        column.addView(leave, llp);

        boolean host = myId == roomHostId;
        startButton.setVisibility(host && "idle".equals(roomStatus) ? View.VISIBLE : View.GONE);
        restartButton.setVisibility("results".equals(roomStatus) ? View.VISIBLE : View.GONE);
    }

    private void onRaceStart(String[] p) {
        if (p.length < 6) return;
        raceText = unb64(p[3]);
        raceDone = false;
        raceStart = System.currentTimeMillis();
        startScreen();
        String raceLangLabel = p.length > 7 && p[7].length() > 0 ? p[7] : roomLang;
        TextView title = text("联机竞速 · " + raceLangLabel, 25, TEXT);
        column.addView(title);
        raceStatus = text("0 / " + raceText.length() + " · 等待输入", 12, CYAN);
        raceStatus.setPadding(0, dp(6), 0, dp(10));
        column.addView(raceStatus);

        raceCode = text(raceText, 19, MUTED);
        raceCode.setTypeface(mono());
        raceCode.setPadding(dp(14), dp(14), dp(14), dp(14));
        ScrollView codeScroll = new ScrollView(this);
        codeScroll.setBackground(bg(PANEL, LINE, 10));
        codeScroll.addView(raceCode);
        codeScroll.setOnTouchListener(new View.OnTouchListener() {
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
        column.addView(codeScroll, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(190)));

        TextView label = text("打字槽（手机输入）", 12, CYAN);
        label.setPadding(0, dp(12), 0, dp(5));
        column.addView(label);

        raceInput = new EditText(this);
        raceInput.setTextSize(18);
        raceInput.setTextColor(TEXT);
        raceInput.setTypeface(mono());
        raceInput.setHint("在这里输入代码…");
        raceInput.setHintTextColor(DIM);
        raceInput.setSingleLine(false);
        raceInput.setHorizontallyScrolling(false);
        raceInput.setMinLines(2);
        raceInput.setMaxLines(4);
        raceInput.setGravity(Gravity.TOP | Gravity.START);
        raceInput.setImeOptions(EditorInfo.IME_ACTION_NONE);
        raceInput.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                | android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        raceInput.setBackground(bg(PANEL2, CYAN, 10));
        raceInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        column.addView(raceInput, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(76)));
        TextView enterHint = text("打字槽 · Enter / 回车 = 换行", 10, AMBER);
        enterHint.setPadding(dp(2), dp(4), 0, dp(2));
        column.addView(enterHint);

        raceInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void afterTextChanged(Editable s) {
                if (raceDone) return;
                String typed = s.toString();
                int matched = 0;
                while (matched < typed.length() && matched < raceText.length()
                        && typed.charAt(matched) == raceText.charAt(matched)) matched++;
                SpannableString span = new SpannableString(raceText);
                if (matched > 0) span.setSpan(new ForegroundColorSpan(CYAN), 0, matched, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                if (matched < raceText.length()) span.setSpan(new BackgroundColorSpan(0x553FE0FF),
                        matched, matched + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                raceCode.setText(span);
                raceStatus.setText(matched + " / " + raceText.length() + " · 已发送");
                send("TYPE|" + b64(typed) + "|" + typed.length() + "|0");
            }
        });

        Button back = new Button(this);
        back.setText(I18n.t("返回"));
        back.setTypeface(bold());
        back.setTextColor(MUTED);
        back.setBackground(bg(PANEL2, LINE, 8));
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { send("LEAVE"); roomId = 0; showLobby(); }
        });
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(44));
        blp.topMargin = dp(12);
        column.addView(back, blp);

        raceInput.requestFocus();
        raceInput.postDelayed(new Runnable() {
            @Override public void run() {
                InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(raceInput, InputMethodManager.SHOW_IMPLICIT);
            }
        }, 300);
    }

    private void onRacePlayers(String[] p) {
        if (raceStatus == null || p.length < 3) return;
        raceStatus.setText("已发送 · 服务器玩家数 " + p[2].split(";").length);
    }

    private void onRaceEnd(String[] p) {
        raceDone = true;
        String winner = p.length > 1 ? unb64(p[1]) : "—";
        new AlertDialog.Builder(this)
                .setTitle("联机竞速结束")
                .setMessage("获胜者：" + winner + "\n\n可以等待房主重开，或离开联机。")
                .setPositiveButton("留在房间", null)
                .setNegativeButton("离开", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        send("LEAVE"); roomId = 0; showLobby();
                    }
                }).show();
    }

    private void send(String line) {
        if (!connected || writer == null) return;
        try {
            writer.write(line + "\n");
            writer.flush();
        } catch (Exception ignored) {}
    }

    private String b64(String s) {
        return Base64.encodeToString(s.getBytes(java.nio.charset.StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    private String unb64(String s) {
        try {
            return new String(Base64.decode(s, Base64.NO_WRAP), java.nio.charset.StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    private int parseInt(String s) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return 0; }
    }

    private void toast(String s) {
        Toast.makeText(this, s, Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onDestroy() {
        if (localServer != null) localServer.stop();
        super.onDestroy();
    }

    private void closeAndFinish() {
        send("LEAVE");
        try { if (socket != null) socket.close(); } catch (Exception ignored) {}
        finish();
    }

    @Override
    public void onBackPressed() {
        if (roomId != 0) { send("LEAVE"); roomId = 0; showLobby(); return; }
        closeAndFinish();
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
    }
}







