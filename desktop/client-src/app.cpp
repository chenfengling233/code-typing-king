#include "app.h"
#include <fstream>
#include "base64.h"
#include "dpi.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cwctype>
#include <sstream>
#include <ctime>

namespace cr {

static const D2D1_COLOR_F BG = C(0.020f, 0.030f, 0.050f);
static const D2D1_COLOR_F PANEL = C(0.050f, 0.075f, 0.120f, 0.96f);
static const D2D1_COLOR_F PANEL2 = C(0.065f, 0.095f, 0.150f, 0.96f);
static const D2D1_COLOR_F LINE = C(0.16f, 0.24f, 0.37f, 0.85f);
static const D2D1_COLOR_F TEXT = C(1.0f, 1.0f, 1.0f);
static const D2D1_COLOR_F MUTED = C(0.76f, 0.83f, 0.93f);
static const D2D1_COLOR_F DIM = C(0.52f, 0.62f, 0.77f);
static const D2D1_COLOR_F CYAN = C(0.25f, 0.88f, 1.0f);
static const D2D1_COLOR_F PURPLE = C(0.60f, 0.48f, 1.0f);
static const D2D1_COLOR_F PINK = C(1.0f, 0.37f, 0.56f);
static const D2D1_COLOR_F LIME = C(0.71f, 1.0f, 0.36f);
static const D2D1_COLOR_F AMBER = C(1.0f, 0.78f, 0.34f);

static std::wstring W(const std::string& s) { return wide(s); }
static int I(const std::string& s) { try { return std::stoi(s); } catch (...) { return 0; } }
static uint64_t nowMs() { return GetTickCount64(); }

static std::vector<std::string> split(const std::string& s, char sep) {
    std::vector<std::string> out;
    size_t start = 0;
    for (;;) {
        size_t p = s.find(sep, start);
        if (p == std::string::npos) {
            out.push_back(s.substr(start));
            break;
        }
        out.push_back(s.substr(start, p - start));
        start = p + 1;
    }
    return out;
}

static std::wstring fmtTime(int ms) {
    if (ms < 0) return L"∞";
    int total = ms / 1000;
    wchar_t buf[32];
    swprintf(buf, 32, L"%02d:%02d", total / 60, total % 60);
    return buf;
}

static std::wstring fmtSec(double sec) {
    wchar_t buf[32];
    swprintf(buf, 32, L"%.1f s", sec);
    return buf;
}

static std::wstring fmtInt(int v) {
    wchar_t buf[32];
    swprintf(buf, 32, L"%d", v);
    return buf;
}

struct KeyInfo {
    wchar_t ch = 0;
    std::string base;
    bool needShift = false;
    std::wstring title;
    std::wstring finger;
    std::string shiftSide;
};

static std::string oneAscii(wchar_t ch) {
    if (ch >= 0 && ch < 128) return std::string(1, (char)ch);
    return "?";
}

static std::pair<std::wstring, std::wstring> fingerFor(const std::string& base) {
    static const std::pair<const char*, std::pair<const wchar_t*, const wchar_t*>> groups[] = {
        {"`1qaz", {L"左手", L"小指"}},
        {"2wsx", {L"左手", L"无名指"}},
        {"3edc", {L"左手", L"中指"}},
        {"45rtfgvb", {L"左手", L"食指"}},
        {"67yuhjnm", {L"右手", L"食指"}},
        {"8ik,", {L"右手", L"中指"}},
        {"9ol.", {L"右手", L"无名指"}},
        {"0p;/-=[]\\'", {L"右手", L"小指"}},
    };
    for (auto& g : groups) {
        if (std::string(g.first).find(base) != std::string::npos) {
            return {g.second.first, g.second.second};
        }
    }
    return {L"右手", L"小指"};
}

static std::wstring modeLabel(const std::string& id) {
    if (id == "timed") return L"限时竞速";
    if (id == "racebot") return L"竞速人机";
    if (id == "practice") return L"无尽 + AI 陪练";
    if (id == "hack") return L"Hacknet 攻防";
    if (id == "melee") return L"Hacknet 混战";
    return L"无尽竞速";
}

static std::wstring langLabel(const std::string& id) {
    if (id == "js") return L"JavaScript";
    if (id == "python") return L"Python";
    if (id == "rust") return L"Rust";
    if (id == "cpp") return L"C++";
    if (id == "sql") return L"SQL";
    if (id == "bash") return L"Bash";
    if (id == "css") return L"CSS";
    if (id == "html") return L"HTML";
    if (id == "hacknet") return L"Hacknet";
    return L"混合";
}

static KeyInfo aidKeyInfo(wchar_t ch) {
    KeyInfo k;
    k.ch = ch;
    if (ch == L'\n') {
        k.base = "enter";
        k.title = L"Enter / 回车键";
        k.finger = L"右手小指按 Enter 换行";
        return k;
    }
    if (ch == L' ') {
        k.base = "space";
        k.title = L"Space / 空格键";
        k.finger = L"大拇指按空格";
        return k;
    }
    std::wstring shiftMap = L"~!@#$%^&*()_+{}|:\"<>?";
    std::wstring shiftBase = L"`1234567890-=[]\\;',./";
    wchar_t base = ch;
    if (ch >= L'A' && ch <= L'Z') {
        base = (wchar_t)towlower(ch);
        k.needShift = true;
    } else {
        size_t p = shiftMap.find(ch);
        if (p != std::wstring::npos) {
            base = shiftBase[p];
            k.needShift = true;
        }
    }
    k.base = oneAscii(base);
    auto f = fingerFor(k.base);
    std::wstring keyLabel = (base == L' ') ? L"Space" : std::wstring(1, (wchar_t)towupper(base));
    if (k.needShift) {
        bool left = (f.first == L"右手");
        k.shiftSide = left ? "left" : "right";
        std::wstring shiftText = left ? L"左手小指按住左 Shift" : L"右手小指按住右 Shift";
        k.title = L"按住 Shift，再按 " + keyLabel;
        k.finger = f.first + f.second + L"按 " + keyLabel + L"；" + shiftText;
    } else {
        k.title = L"按 " + keyLabel;
        k.finger = f.first + f.second + L"按 " + keyLabel;
    }
    return k;
}

App::App() {}
App::~App() { shutdown(); }

bool App::init(HWND hwnd) {
    hwnd_ = hwnd;
    if (!r_.init(hwnd)) return false;
    {
        std::ifstream f("lang.txt");
        int v = -1;
        if (f >> v && v >= 0 && v < 6) {
            uiLang_ = v;
        } else {
            screen_ = Screen::Lang;
        }
        std::ifstream tf("theme.txt");
        int th = 0, cu = 0;
        if (tf >> th >> cu) {
            theme_ = std::max(0, std::min(4, th));
            cursor_ = std::max(0, std::min(2, cu));
        }
    }
    // ShowCursor(FALSE);
    startServerIfNeeded();
    return true;
}

void App::shutdown() {
    // ShowCursor(TRUE);
    if (serverStarted_) stopServer();
    if (lobbyServerStarted_ && lobbyPi_.hProcess) {
        TerminateProcess(lobbyPi_.hProcess, 0);
        CloseHandle(lobbyPi_.hThread);
        CloseHandle(lobbyPi_.hProcess);
        lobbyPi_ = {};
        lobbyServerStarted_ = false;
    }
    r_.shutdown();
}

void App::startServerIfNeeded() {
    if (net_.connectTo("127.0.0.1", 3210)) {
        status_ = "已连接主机 :3210";
        return;
    }
    wchar_t exe[MAX_PATH];
    GetModuleFileNameW(nullptr, exe, MAX_PATH);
    std::wstring dir(exe);
    size_t p = dir.find_last_of(L"\\/");
    if (p != std::wstring::npos) dir = dir.substr(0, p);
    std::wstring py = dir + L"\\python\\python.exe";
    std::wstring script = dir + L"\\server.py";
    if (GetFileAttributesW(py.c_str()) == INVALID_FILE_ATTRIBUTES ||
        GetFileAttributesW(script.c_str()) == INVALID_FILE_ATTRIBUTES) {
        status_ = "未找到 python\\python.exe 或 server.py";
        return;
    }
    std::wstring cmd = L"\"" + py + L"\" \"" + script + L"\" --port 3210";
    STARTUPINFOW si{};
    si.cb = sizeof(si);
    si.dwFlags = STARTF_USESHOWWINDOW;
    si.wShowWindow = SW_HIDE;
    std::vector<wchar_t> mutableCmd(cmd.begin(), cmd.end());
    mutableCmd.push_back(0);
    if (CreateProcessW(py.c_str(), mutableCmd.data(), nullptr, nullptr, FALSE,
                       CREATE_NO_WINDOW, nullptr, dir.c_str(), &si, &serverPi_)) {
        serverStarted_ = true;
        status_ = "正在启动主机…";
    } else {
        status_ = "无法启动主机";
        return;
    }
    for (int i = 0; i < 30; i++) {
        Sleep(100);
        if (net_.connectTo("127.0.0.1", 3210)) {
            status_ = "已连接主机 :3210";
            return;
        }
    }
    status_ = "连接主机失败";
}

void App::stopServer() {
    if (serverStarted_ && serverPi_.hProcess) {
        TerminateProcess(serverPi_.hProcess, 0);
        CloseHandle(serverPi_.hThread);
        CloseHandle(serverPi_.hProcess);
        serverPi_ = {};
    }
    serverStarted_ = false;
}

void App::connectToHost() {
    if (!net_.connected()) {
        if (net_.connectTo("127.0.0.1", 3210)) status_ = "已连接主机 :3210";
    }
}

void App::startLobbyServerIfNeeded(const std::string& host) {
    if (host != "127.0.0.1") return;
    wchar_t exe[MAX_PATH];
    GetModuleFileNameW(nullptr, exe, MAX_PATH);
    std::wstring dir(exe);
    size_t p = dir.find_last_of(L"\\/");
    if (p != std::wstring::npos) dir = dir.substr(0, p);
    std::wstring py = dir + L"\\python\\python.exe";
    std::wstring script = dir + L"\\lobby_server.py";
    if (GetFileAttributesW(py.c_str()) == INVALID_FILE_ATTRIBUTES ||
        GetFileAttributesW(script.c_str()) == INVALID_FILE_ATTRIBUTES) return;
    std::wstring cmd = L"\"" + py + L"\" \"" + script + L"\" --port 3211";
    STARTUPINFOW si{};
    si.cb = sizeof(si);
    si.dwFlags = STARTF_USESHOWWINDOW;
    si.wShowWindow = SW_HIDE;
    std::vector<wchar_t> mutableCmd(cmd.begin(), cmd.end());
    mutableCmd.push_back(0);
    if (CreateProcessW(py.c_str(), mutableCmd.data(), nullptr, nullptr, FALSE,
                       CREATE_NO_WINDOW, nullptr, dir.c_str(), &si, &lobbyPi_)) {
        lobbyServerStarted_ = true;
    }
}

void App::connectLobby(const std::string& host) {
    if (host.empty()) return;
    if (!lobbyNet_.connectTo(host, 3211)) {
        startLobbyServerIfNeeded(host);
        for (int i = 0; i < 25; i++) {
            Sleep(100);
            if (lobbyNet_.connectTo(host, 3211)) break;
        }
    }
    if (!lobbyNet_.connected()) {
        lobbyError_ = L"无法连接联机大厅端口 3211";
        return;
    }
    inLobby_ = true;
    inRoom_ = false;
    lobbyNet_.sendLine("HELLO|" + b64encode(lobbyName_));
    screen_ = Screen::Lobby;
    lobbyError_.clear();
}

void App::leaveLobbyRoom() {
    if (inRoom_) {
        lobbyNet_.sendLine("LEAVE");
        inRoom_ = false;
    }
    screen_ = Screen::Lobby;
}

void App::pollLobby() {
    if (!lobbyNet_.connected()) return;
    std::vector<std::string> lines;
    lobbyNet_.poll(lines);
    for (auto& l : lines) handleLobbyLine(l);
}

void App::handleLobbyLine(const std::string& line) {
    auto p = split(line, '|');
    if (p.empty()) return;
    const std::string& t = p[0];
    if (t == "WELCOME" && p.size() >= 2) {
        myId_ = I(p[1]);
        inLobby_ = true;
    } else if (t == "ROOMLIST" && p.size() >= 2) {
        rooms_.clear();
        roomListCount_ = I(p[1]);
    } else if (t == "ROOM" && p.size() >= 9) {
        RoomInfo r;
        r.id = I(p[1]);
        r.name = W(b64decode(p[2]));
        r.mode = p[3];
        r.lang = p[4];
        r.status = p[5];
        r.players = I(p[6]);
        r.maxPlayers = I(p[7]);
        r.host = W(b64decode(p[8]));
        rooms_.push_back(r);
    } else if (t == "JOINED" && p.size() >= 2) {
        inRoom_ = true;
        roomId_ = I(p[1]);
        screen_ = Screen::Room;
        lobbyError_.clear();
    } else if (t == "ROOMSTATE" && p.size() >= 9) {
        roomId_ = I(p[1]);
        roomName_ = W(b64decode(p[2]));
        roomMode_ = p[3];
        roomLang_ = p[4];
        roomPractice_ = p[5] == "1";
        roomStatus_ = p[6];
        roomHostId_ = I(p[7]);
        roomPlayers_.clear();
        if (!p[8].empty()) {
            for (auto& item : split(p[8], ';')) {
                auto q = split(item, ':');
                if (q.size() < 3) continue;
                RoomPlayer rp;
                rp.id = I(q[0]);
                rp.name = W(b64decode(q[1]));
                rp.host = q[2] == "1";
                if (q.size() > 3) rp.faction = q[3];
                roomPlayers_.push_back(rp);
            }
        }
        if (inRoom_ && (screen_ == Screen::Lobby || screen_ == Screen::Room)) screen_ = Screen::Room;
    } else if (t == "ROOMCFG" && p.size() >= 3) {
        roomAi_ = I(p[1]);
        roomFactions_ = I(p[2]);
    } else if (t == "LEFT") {
        inRoom_ = false;
        screen_ = Screen::Lobby;
    } else if (t == "ERROR" && p.size() >= 2) {
        lobbyError_ = W(b64decode(p[1]));
    } else if (t == "RACE_START" && p.size() >= 6) {
        screen_ = Screen::Race;
        resetRace();
        race_.mode = p[1];
        race_.durationMs = I(p[2]);
        race_.text = W(b64decode(p[3]));
        race_.round = I(p[5]);
        race_.langLabel = p.size() >= 8 ? W(p[7]) : L"混合";
        race_.title = race_.mode == "timed" ? L"限时竞速" : race_.mode == "racebot" ? L"竞速人机" :
                      race_.mode == "practice" ? L"无尽竞速 · AI 陪练" : L"无尽竞速";
        race_.leftMs = race_.durationMs ? race_.durationMs : -1;
        race_.startTick = nowMs();
        race_.players.clear();
        hintOpen_ = false;
        hintWrongStreak_ = 0;
        hintWrongTotal_ = 0;
        hintLastInput_ = nowMs();
        hintSuppressUntil_ = 0;
    } else if (t == "RACE_PLAYERS" && p.size() >= 3) {
        if (race_.leftMs >= 0 || p[1] != "-1") race_.leftMs = I(p[1]);
        if (!p[2].empty()) {
            for (auto& item : split(p[2], ';')) {
                auto q = split(item, ':');
                if (q.size() < 4) continue;
                int id = I(q[0]);
                RacePlayer* found = nullptr;
                for (auto& rp : race_.players) if (rp.id == id) found = &rp;
                if (!found) {
                    RacePlayer rp;
                    rp.id = id;
                    for (auto& member : roomPlayers_) if (member.id == id) rp.name = member.name;
                    race_.players.push_back(rp);
                    found = &race_.players.back();
                }
                found->matched = I(q[1]);
                found->wpm = I(q[2]);
                found->done = q[3] == "1";
            }
        }
    } else if (t == "RACE_END" && p.size() >= 3) {
        result_.hack = false;
        result_.mode = race_.mode;
        result_.title = L"联机竞速";
        result_.winner = W(b64decode(p[1]));
        result_.reason = W(b64decode(p[2]));
        result_.wpm = 0;
        result_.acc = 0;
        result_.seconds = 0;
        screen_ = Screen::Results;
    } else if (t == "VOTES" && p.size() >= 3) {
        votes_ = I(p[1]);
        status_ = "重开投票 " + p[1] + "/" + p[2];
    }
}

void App::resize() {
    RECT rc;
    GetClientRect(hwnd_, &rc);
    UINT dpi = DpiForWindowSafe(hwnd_);
    if (!dpi) dpi = 96;
    r_.resize(rc.right - rc.left, rc.bottom - rc.top, dpi);
}

void App::frame() {
    connectToHost();
    pollNet();
    pollLobby();
    if (screen_ == Screen::Race && race_.dirty && !race_.rest) {
        uint64_t now = nowMs();
        bool full = race_.typed.size() >= race_.text.size();
        if (full || now - race_.lastSend > 45) sendTyped();
    }
    if (screen_ == Screen::Race && !race_.rest && hintMode_ == "smart" && !hintOpen_ &&
        hintLastInput_ && nowMs() - hintLastInput_ >= 6000 && nowMs() >= hintSuppressUntil_) {
        openHint(L"无输入 6 秒");
    }

    r_.begin();
    r_.clear(themeBg());
    D2D1_COLOR_F tint = themeAccent();
    tint.a = 0.03f;
    r_.fillRect(0, 0, r_.width(), r_.height(), tint);

    // Faint grid.
    for (float x = 0; x < r_.width(); x += 48)
        r_.line(x, 0, x, r_.height(), C(0.12f, 0.20f, 0.32f, 0.10f));
    for (float y = 0; y < r_.height(); y += 48)
        r_.line(0, y, r_.width(), y, C(0.12f, 0.20f, 0.32f, 0.10f));

    switch (screen_) {
        case Screen::Lang: drawLang(); break;
        case Screen::Theme: drawTheme(); break;
        case Screen::Menu: drawMenu(); break;
        case Screen::RaceMenu: drawRaceMenu(); break;
        case Screen::Options: drawOptions(); break;
        case Screen::Melee: drawMelee(); break;
        case Screen::Setup: drawSetup(); break;
        case Screen::LobbyConnect: drawLobbyConnect(); break;
        case Screen::Lobby: drawLobby(); break;
        case Screen::Room: drawRoom(); break;
        case Screen::Race: drawRace(); break;
        case Screen::Hack: drawHack(); break;
        case Screen::Results: drawResults(); break;
    }
    drawMusic();
    r_.end();
}

void App::pollNet() {
    std::vector<std::string> lines;
    net_.poll(lines);
    for (auto& l : lines) handleLine(l);
}

void App::handleLine(const std::string& line) {
    auto p = split(line, '|');
    if (p.empty()) return;
    const std::string& t = p[0];
    if (t == "HELLO") {
        status_ = "已连接主机 :3210";
    } else if (t == "RACE_START" && p.size() >= 6) {
        lastMode_ = p[1];
        screen_ = Screen::Race;
        resetRace();
        race_.mode = p[1];
        race_.durationMs = I(p[2]);
        race_.text = W(b64decode(p[3]));
        race_.round = I(p[5]);
        race_.langLabel = p.size() >= 8 ? W(p[7]) : L"混合";
        race_.title = race_.mode == "timed" ? L"限时竞速" : race_.mode == "racebot" ? L"竞速人机" :
                      race_.mode == "practice" ? L"无尽竞速 · AI 陪练" : L"无尽竞速";
        race_.leftMs = race_.durationMs ? race_.durationMs : -1;
        race_.startTick = nowMs();
        hintOpen_ = false;
        hintWrongStreak_ = 0;
        hintWrongTotal_ = 0;
        hintLastInput_ = nowMs();
        hintSuppressUntil_ = 0;
        status_ = "连接正常";
    } else if (t == "RACE_STATE" && p.size() >= 5) {
        race_.leftMs = I(p[1]);
        race_.aiMatched = I(p[2]);
        race_.aiWpm = I(p[3]);
        race_.aiDone = p[4] == "1";
    } else if (t == "RACE_REST" && p.size() >= 3) {
        race_.round = I(p[1]);
        race_.restMs = I(p[2]);
        race_.rest = true;
        race_.restStart = nowMs();
        race_.typed.clear();
        race_.keys = 0;
        race_.errors = 0;
    } else if (t == "RACE_END" && p.size() >= 7) {
        result_.hack = false;
        result_.mode = race_.mode;
        result_.title = race_.title;
        result_.winner = W(p[1]);
        result_.reason = W(p[2]);
        result_.wpm = I(p[3]);
        result_.acc = I(p[4]);
        result_.seconds = atof(p[5].c_str());
        result_.text = W(b64decode(p[6]));
        screen_ = Screen::Results;
    } else if (t == "HACK_START" && p.size() >= 5) {
        lastMode_ = p[1];
        screen_ = Screen::Hack;
        resetHack();
        hack_.botCount = I(p[2]);
        hack_.leftMs = I(p[3]);
        hack_.target = "—";
        hack_.log = W("HACKNET REMOTE SHELL\n输入 help 查看指令。\nscan 发现节点，connect <ip> 接入。\n");
        status_ = p[1] == "melee" ? "Hacknet 混战 · 混战" : "Hacknet 攻防";
    } else if (t == "HACK_STATE" && p.size() >= 20) {
        hack_.score = I(p[1]);
        hack_.botScore = I(p[2]);
        hack_.target = p[3];
        hack_.probed = p[4] == "1";
        hack_.access = p[5] == "1";
        hack_.ports = p[6] == "—" ? std::vector<std::string>{} : split(p[6], ';');
        hack_.files.clear();
        if (!p[7].empty()) {
            for (auto& item : split(p[7], ';')) {
                HackFile f;
                size_t a = item.rfind('/');
                if (a == std::string::npos) continue;
                size_t b = item.rfind('/', a - 1);
                if (b == std::string::npos) continue;
                size_t c = item.rfind('/', b - 1);
                if (c == std::string::npos) continue;
                f.path = item.substr(0, c);
                f.points = I(item.substr(c + 1, b - c - 1));
                f.downloaded = item.substr(b + 1, a - b - 1) == "1";
                f.deleted = item.substr(a + 1) == "1";
                hack_.files.push_back(f);
            }
        }
        hack_.cracked = p[8].empty() ? std::vector<std::string>{} : split(p[8], ',');
        hack_.log = W(b64decode(p[9]));
        hack_.leftMs = I(p[10]);
        hack_.recrack = I(p[11]);
        hack_.ownFiles.clear();
        if (!p[12].empty()) {
            for (auto& item : split(p[12], ';')) {
                HackFile f;
                size_t a = item.rfind('/');
                if (a == std::string::npos) continue;
                size_t b = item.rfind('/', a - 1);
                if (b == std::string::npos) continue;
                f.path = item.substr(0, b);
                f.points = I(item.substr(b + 1, a - b - 1));
                f.deleted = item.substr(a + 1) == "1";
                hack_.ownFiles.push_back(f);
            }
        }
        hack_.botScores.clear();
        if (!p[13].empty()) {
            for (auto& v : split(p[13], ',')) hack_.botScores.push_back(I(v));
        }
        hack_.lockMs = I(p[14]);
        hack_.alarm = W(b64decode(p[15]));
        hack_.factions = I(p[16]);
        hack_.fwSolved = p[17] == "1";
        hack_.fwAnalyze = I(p[18]);
        hack_.decrypted = p[19] == "1";
    } else if (t == "HACK_END" && p.size() >= 4) {
        result_.hack = true;
        result_.mode = lastMode_;
        result_.title = lastMode_ == "melee" ? L"Hacknet 混战" : L"Hacknet 攻防";
        result_.score = I(p[1]);
        result_.botScore = I(p[2]);
        result_.reason = W(p[3]);
        result_.winner = result_.score >= result_.botScore ? L"你" : L"大肥鱼";
        screen_ = Screen::Results;
    } else if (t == "MENU") {
        screen_ = Screen::Menu;
    }
}

void App::sendStart(const std::string& mode) {
    if (inRoom_) {
        lobbyNet_.sendLine("RESTART");
        status_ = "已投票重开";
        return;
    }
    lastMode_ = mode;
    if (mode == "melee") {
        net_.sendLine("START|melee|hacknet|0|" + std::to_string(meleeBots_) + "|" + std::to_string(meleeFactions_));
    } else {
        int bots = mode == "hack" ? 1 : meleeBots_;
        int factions = mode == "hack" ? 0 : meleeFactions_;
        net_.sendLine("START|" + mode + "|" + lastLang_ + "|" + (lastPractice_ ? "1" : "0") + "|" +
                      std::to_string(bots) + "|" + std::to_string(factions) + "|" + lastDiff_);
    }
    status_ = "已发送开始：" + mode;
}

void App::sendTyped() {
    if (inRoom_ ? !lobbyNet_.connected() : !net_.connected()) return;
    NetClient& n = inRoom_ ? lobbyNet_ : net_;
    n.sendLine("TYPE|" + b64encode(utf8(race_.typed)) + "|" + std::to_string(race_.keys) + "|" + std::to_string(race_.errors));
    race_.dirty = false;
    race_.lastSend = nowMs();
}

void App::sendHack() {
    if (hack_.input.empty()) return;
    net_.sendLine("HACK|" + b64encode(hack_.input));
    hack_.input.clear();
}

void App::resetRace() {
    race_ = RaceView{};
}

void App::resetHack() {
    hack_ = HackView{};
}

void App::onChar(wchar_t ch) {
    if (screen_ == Screen::LobbyConnect) {
        if (ch == L'\r' || ch == L'\n') {
            connectLobby(lobbyIp_);
            return;
        }
        if (ch >= 32) {
            if (lobbyField_ == 0) {
                if (ch < 128 && lobbyIp_.size() < 40) lobbyIp_.push_back((char)ch);
            } else {
                std::string add = utf8(std::wstring(1, ch));
                if (lobbyName_.size() + add.size() <= 36) lobbyName_ += add;
            }
        }
        return;
    }
    if (screen_ == Screen::Race) {
        if (race_.rest || race_.text.empty()) return;
        if (ch == L'\r' || ch == L'\n') ch = L'\n';
        if (ch < 32 && ch != L'\n') return;
        if (race_.typed.size() >= race_.text.size()) return;
        size_t i = race_.typed.size();
        wchar_t expected = race_.text[i];
        race_.typed.push_back(ch);
        race_.keys++;
        hintLastInput_ = nowMs();
        if (ch != expected) {
            race_.errors++;
            hintWrongStreak_++;
            hintWrongTotal_++;
            if (hintMode_ == "instant" || hintWrongStreak_ >= 2 || hintWrongTotal_ >= 3) {
                openHint(hintMode_ == "instant" ? L"即时纠错" : L"连续错按", ch);
            }
        } else {
            hintWrongStreak_ = 0;
            if (hintOpen_) hintOpen_ = false;
        }
        if (ch == L'\n' && race_.text.compare(0, race_.typed.size(), race_.typed) == 0) {
            size_t j = race_.typed.size();
            while (j < race_.text.size() && race_.text[j] == L' ') {
                race_.typed.push_back(L' ');
                j++;
            }
        }
        race_.dirty = true;
        if (race_.typed.size() >= race_.text.size()) sendTyped();
    } else if (screen_ == Screen::Hack) {
        if (ch == L'\r' || ch == L'\n') {
            sendHack();
        } else if (ch >= 32 && hack_.input.size() < 120) {
            if (ch < 128) hack_.input.push_back((char)ch);
        }
    }
}

void App::onKey(WPARAM key) {
    if (screen_ == Screen::LobbyConnect) {
        if (key == VK_BACK) {
            std::string* field = lobbyField_ == 0 ? &lobbyIp_ : &lobbyName_;
            while (!field->empty() && ((unsigned char)field->back() & 0xC0) == 0x80) field->pop_back();
            if (!field->empty()) field->pop_back();
            return;
        }
        if (key == VK_TAB) {
            lobbyField_ = 1 - lobbyField_;
            return;
        }
        return;
    }
    if (key == 'M' && music_.active() && screen_ != Screen::Race && screen_ != Screen::Hack) {
        music_.toggle();
        return;
    }
    if (key == VK_ESCAPE) {        if (screen_ == Screen::Setup || screen_ == Screen::LobbyConnect) {
            screen_ = Screen::Menu;
            return;
        }
        if (screen_ == Screen::Lobby) {
            screen_ = Screen::Menu;
            return;
        }
        if (screen_ == Screen::Room) {
            leaveLobbyRoom();
            return;
        }
        if (screen_ == Screen::Race || screen_ == Screen::Hack || screen_ == Screen::Results) {
            if (inRoom_) {
                leaveLobbyRoom();
                return;
            }
        }
        if (screen_ != Screen::Menu) {
            net_.sendLine("MENU");
            screen_ = Screen::Menu;
        } else {
            running_ = false;
        }
        return;
    }
    if (screen_ == Screen::Race && key == VK_BACK && !race_.rest) {
        if (!race_.typed.empty()) {
            race_.typed.pop_back();
            race_.dirty = true;
            hintLastInput_ = nowMs();
            if (hintOpen_) hintOpen_ = false;
            sendTyped();
        }
    } else if (screen_ == Screen::Hack && key == VK_BACK) {
        if (!hack_.input.empty()) hack_.input.pop_back();
    }
}

void App::onMouseMove(float x, float y) {
    mouseX_ = x;
    mouseY_ = y;
}

void App::onMouseDown(float x, float y) {
    if (screen_ == Screen::Menu && x >= btnLobby_[0] && x <= btnLobby_[0] + btnLobby_[2] &&
        y >= btnLobby_[1] && y <= btnLobby_[1] + btnLobby_[3]) {
        screen_ = (inLobby_ && lobbyNet_.connected()) ? Screen::Lobby : Screen::LobbyConnect;
        return;
    }
    if (screen_ == Screen::Menu && x >= btnLang_[0] && x <= btnLang_[0] + btnLang_[2] &&
        y >= btnLang_[1] && y <= btnLang_[1] + btnLang_[3]) {
        screen_ = Screen::Lang;
        return;
    }
    if (screen_ == Screen::Lang) { langClick(x, y); return; }
    if (screen_ == Screen::Theme) { themeClick(x, y); return; }
    if (x >= musicButton_[0] && x <= musicButton_[0] + musicButton_[2] &&
        y >= musicButton_[1] && y <= musicButton_[1] + musicButton_[3]) {
        if (music_.active()) music_.toggle();
        else music_.openDialog(hwnd_);
        return;
    }
    if (screen_ == Screen::Race && hintOpen_ &&
        x >= btnHintClose_[0] && x <= btnHintClose_[0] + btnHintClose_[2] &&
        y >= btnHintClose_[1] && y <= btnHintClose_[1] + btnHintClose_[3]) {
        closeHint();
        return;
    }
    if (screen_ == Screen::Menu) menuClick(x, y);
    else if (screen_ == Screen::RaceMenu) raceMenuClick(x, y);
    else if (screen_ == Screen::Options) optionsClick(x, y);
    else if (screen_ == Screen::Melee) meleeClick(x, y);
    else if (screen_ == Screen::Setup) setupClick(x, y);
    else if (screen_ == Screen::LobbyConnect) lobbyConnectClick(x, y);
    else if (screen_ == Screen::Lobby) lobbyClick(x, y);
    else if (screen_ == Screen::Room) roomClick(x, y);
    else if (screen_ == Screen::Results) resultsClick(x, y);
}

void App::openSetup(const std::string& mode, bool practice) {
    setupMode_ = mode;
    setupPractice_ = practice && mode == "endless";
    if (mode == "hack" || mode == "melee") setupLang_ = "hacknet";
    else if (setupLang_ == "hacknet" || setupLang_.empty()) setupLang_ = "mixed";
    screen_ = Screen::Setup;
    status_ = "配置模式后进入";
}

void App::menuClick(float x, float y) {
    for (auto& c : cards_) {
        if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
            if (c.mode == "exit") {
                running_ = false;
            } else if (c.mode == "music") {
                if (music_.active()) music_.toggle();
                else music_.openDialog(hwnd_);
            } else {
                // 简化菜单：竞速进入语言页，混战进入独立设置页，Hacknet 攻防直接开始。
                if (c.mode == "melee_setup") {
                    screen_ = Screen::Melee;
                } else if (c.mode == "race_menu") {
                    screen_ = Screen::RaceMenu;
                } else if (c.mode == "hack") {
                    setupMode_ = "hack";
                    setupLang_ = "hacknet";
                    startSetup();
                } else {
                    pendingMode_ = c.mode == "practice" ? "endless" : c.mode;
                    pendingPractice_ = c.mode == "practice";
                    setupPractice_ = false;
                    screen_ = Screen::Options;
                }
            }
            return;
        }
    }
}

void App::startSetup() {
    if (!net_.connected()) {
        status_ = "未连接主机";
        return;
    }
    bool practice = setupMode_ == "endless" && setupPractice_;
    std::string mode = setupMode_;
    std::string lang = (mode == "hack" || mode == "melee") ? "hacknet" : setupLang_;
    int bots = mode == "melee" ? meleeBots_ : 1;
    int factions = mode == "melee" ? 0 : 0;
    lastMode_ = practice ? "practice" : mode;
    lastLang_ = lang;
    lastDiff_ = setupDiff_;
    lastPractice_ = practice;
    net_.sendLine("START|" + mode + "|" + lang + "|" + (practice ? "1" : "0") + "|" +
                  std::to_string(bots) + "|" + std::to_string(factions) + "|" + setupDiff_);
    status_ = "已发送开始：" + mode;
}

void App::setupClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    if (setupMode_ != "hack" && setupMode_ != "melee") {
        for (int i = 0; i < 9; i++) {
            if (hit(langRects_[i])) {
                static const char* ids[] = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "css", "html"};
                setupLang_ = ids[i];
                return;
            }
        }
    }
    if (setupMode_ == "endless" && hit(btnPractice_)) {
        setupPractice_ = !setupPractice_;
        return;
    }
    if (setupMode_ != "hack" && setupMode_ != "melee") {
        if (hit(btnHintSmart_)) { hintMode_ = "smart"; return; }
        if (hit(btnHintInstant_)) { hintMode_ = "instant"; return; }
    }
    if (setupMode_ == "melee") {
        if (hit(btnMinus_)) meleeBots_ = std::max(1, meleeBots_ - 1);
        else if (hit(btnPlus_)) meleeBots_ = std::min(8, meleeBots_ + 1);
        else if (hit(btnFaction_)) meleeFactions_ = meleeFactions_ == 0 ? 2 : meleeFactions_ == 2 ? 3 : 0;
    }
    if (hit(btnMeleeStart_)) startSetup();
    else if (hit(btnMeleeBack_)) screen_ = Screen::Menu;
}

void App::resultsClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    if (hit(btnRestart_)) {
        sendStart(lastMode_);
    } else if (hit(btnMenu_)) {
        if (inRoom_) {
            leaveLobbyRoom();
        } else {
            net_.sendLine("MENU");
            screen_ = Screen::Menu;
        }
    }
}

void App::drawMusic() {
    float w = r_.width();
    musicButton_[0] = w - 400;
    musicButton_[1] = 20;
    musicButton_[2] = 190;
    musicButton_[3] = 32;
    bool hover = mouseX_ >= musicButton_[0] && mouseX_ <= musicButton_[0] + 190 &&
                 mouseY_ >= 20 && mouseY_ <= 52;
    r_.roundRect(musicButton_[0], 20, 190, 32, 8,
                 hover ? C(0.08f, 0.14f, 0.20f) : C(0.05f, 0.08f, 0.13f),
                 music_.active() ? LIME : LINE);
    std::wstring label = music_.label();
    if (label.size() > 22) label = label.substr(0, 21) + L"…";
    r_.text(label, musicButton_[0], 20, 190, 32, r_.tiny(), music_.active() ? LIME : MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    drawCursor();
}

void App::drawHeader(const std::wstring& section, const std::wstring& badge) {
    float w = r_.width();
    r_.text(L"代码打字王", 28, 16, 260, 44, r_.h2(), CYAN);
    r_.text(L"DESKTOP", 28 + 160, 24, 200, 30, r_.tiny(), DIM);
    r_.text(section, 28, 56, w - 360, 30, r_.small(), MUTED);
    r_.roundRect(w - 190, 20, 160, 32, 8, C(0.06f, 0.10f, 0.16f), LINE);
    r_.text(badge, w - 185, 22, 150, 28, r_.tiny(), CYAN, DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
}

void App::drawLobbyConnect() {
    float w = r_.width(), h = r_.height();
    drawHeader(L"联机大厅 / LAN LOBBY", L"ONLINE");
    r_.text(L"连接大厅", 60, 108, 400, 50, r_.h1(), TEXT);
    r_.text(L"同一 WiFi：一台电脑运行大厅主机，其他人填写该电脑 IP。", 62, 160, w - 124, 28, r_.small(), MUTED);

    float x = 60, y = 224, pw = 620, ph = 340;
    r_.roundRect(x, y, pw, ph, 16, PANEL, LINE);
    r_.text(L"服务器 IP", x + 30, y + 30, 200, 24, r_.tiny(), CYAN);
    lobbyFieldIp_[0] = x + 30; lobbyFieldIp_[1] = y + 58; lobbyFieldIp_[2] = pw - 60; lobbyFieldIp_[3] = 52;
    r_.roundRect(lobbyFieldIp_[0], lobbyFieldIp_[1], lobbyFieldIp_[2], 52, 8,
                 lobbyField_ == 0 ? C(0.08f, 0.16f, 0.22f) : PANEL2, lobbyField_ == 0 ? CYAN : LINE);
    r_.text(W(lobbyIp_) + (lobbyField_ == 0 ? L"|" : L""), x + 44, y + 58, pw - 88, 52, r_.mono(), TEXT,
            DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"本机填 127.0.0.1；联机填主机局域网 IP。端口 3211。", x + 30, y + 116, pw - 60, 24, r_.tiny(), DIM);

    r_.text(L"玩家代号", x + 30, y + 154, 200, 24, r_.tiny(), CYAN);
    lobbyFieldName_[0] = x + 30; lobbyFieldName_[1] = y + 182; lobbyFieldName_[2] = pw - 60; lobbyFieldName_[3] = 52;
    r_.roundRect(lobbyFieldName_[0], lobbyFieldName_[1], lobbyFieldName_[2], 52, 8,
                 lobbyField_ == 1 ? C(0.08f, 0.16f, 0.22f) : PANEL2, lobbyField_ == 1 ? CYAN : LINE);
    r_.text(W(lobbyName_) + (lobbyField_ == 1 ? L"|" : L""), x + 44, y + 182, pw - 88, 52, r_.mono(), TEXT,
            DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    btnLobbyConnect_[0] = x + 30; btnLobbyConnect_[1] = y + ph - 72; btnLobbyConnect_[2] = 230; btnLobbyConnect_[3] = 50;
    btnLobbyBack_[0] = x + 286; btnLobbyBack_[1] = btnLobbyConnect_[1]; btnLobbyBack_[2] = 160; btnLobbyBack_[3] = 50;
    bool hov = mouseX_ >= btnLobbyConnect_[0] && mouseX_ <= btnLobbyConnect_[0] + 230 &&
               mouseY_ >= btnLobbyConnect_[1] && mouseY_ <= btnLobbyConnect_[1] + 50;
    r_.roundRect(btnLobbyConnect_[0], btnLobbyConnect_[1], 230, 50, 10,
                 hov ? C(0.10f, 0.25f, 0.32f) : PANEL2, CYAN);
    r_.text(L"连接大厅", btnLobbyConnect_[0], btnLobbyConnect_[1], 230, 50, r_.ui(), TEXT,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.roundRect(btnLobbyBack_[0], btnLobbyBack_[1], 160, 50, 10, PANEL, LINE);
    r_.text(L"返回", btnLobbyBack_[0], btnLobbyBack_[1], 160, 50, r_.ui(), MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    if (!lobbyError_.empty()) r_.text(lobbyError_, x, y + ph + 24, w - 120, 26, r_.tiny(), PINK);
}

void App::lobbyConnectClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    if (hit(lobbyFieldIp_)) { lobbyField_ = 0; return; }
    if (hit(lobbyFieldName_)) { lobbyField_ = 1; return; }
    if (hit(btnLobbyConnect_)) {
        std::string ip = lobbyIp_;
        if (ip.rfind("http://", 0) == 0) ip = ip.substr(7);
        if (ip.rfind("https://", 0) == 0) ip = ip.substr(8);
        size_t slash = ip.find('/');
        if (slash != std::string::npos) ip = ip.substr(0, slash);
        size_t colon = ip.find(':');
        if (colon != std::string::npos) ip = ip.substr(0, colon);
        connectLobby(ip);
    } else if (hit(btnLobbyBack_)) {
        screen_ = Screen::Menu;
    }
}

void App::drawLobby() {
    float w = r_.width(), h = r_.height();
    drawHeader(L"联机大厅 / LOBBY", L"ONLINE");
    r_.text(L"大厅", 60, 104, 260, 46, r_.h1(), TEXT);
    r_.text(W(lobbyName_ + " · 服务器 " + lobbyIp_ + ":3211"), 62, 154, w - 124, 26, r_.small(), MUTED);
    if (!lobbyError_.empty()) r_.text(lobbyError_, 60, 184, w - 120, 24, r_.tiny(), PINK);

    float lx = 60, ly = 218, lw = w * 0.58f, rowH = 58;
    r_.roundRect(lx, ly, lw, 620, 16, PANEL, LINE);
    r_.text(L"房间列表", lx + 24, ly + 18, 220, 26, r_.tiny(), CYAN);
    r_.text(std::to_wstring(rooms_.size()) + L" 个房间", lx + lw - 140, ly + 18, 116, 24, r_.tiny(), DIM,
            DWRITE_TEXT_ALIGNMENT_TRAILING);
    for (int i = 0; i < (int)rooms_.size() && i < 7; i++) {
        RoomInfo& room = rooms_[i];
        float ry = ly + 56 + i * (rowH + 8);
        roomRows_[i][0] = lx + 16; roomRows_[i][1] = ry; roomRows_[i][2] = lw - 32; roomRows_[i][3] = rowH;
        bool hover = mouseX_ >= roomRows_[i][0] && mouseX_ <= roomRows_[i][0] + roomRows_[i][2] &&
                     mouseY_ >= ry && mouseY_ <= ry + rowH;
        r_.roundRect(roomRows_[i][0], ry, roomRows_[i][2], rowH, 8,
                     hover ? C(0.08f, 0.13f, 0.20f) : PANEL2, hover ? CYAN : LINE);
        r_.text(room.name, lx + 32, ry + 8, lw - 300, 24, r_.small(), TEXT);
        r_.text(modeLabel(room.mode) + L" · " + langLabel(room.lang) + L" · " + std::to_wstring(room.players) + L"/8",
                lx + 32, ry + 32, lw - 320, 20, r_.tiny(), DIM);
        r_.text(room.status == "idle" ? L"加入" : room.status == "playing" ? L"游戏中" : L"结算中",
                lx + lw - 120, ry + 8, 86, 24, r_.tiny(), room.status == "idle" ? LIME : AMBER,
                DWRITE_TEXT_ALIGNMENT_TRAILING);
    }
    if (rooms_.empty()) {
        r_.text(L"暂无房间。右侧创建一个，或让朋友先开房。", lx + 24, ly + 80, lw - 48, 28, r_.small(), DIM);
    }

    float rx = lx + lw + 18, ry = 218, rw = w - rx - 60;
    r_.roundRect(rx, ry, rw, 620, 16, PANEL, LINE);
    r_.text(L"创建房间", rx + 24, ry + 18, 220, 26, r_.tiny(), CYAN);
    r_.text(L"房主负责开始；最多 8 人。", rx + 24, ry + 48, rw - 48, 24, r_.tiny(), DIM);
    static const wchar_t* modeNames[] = {L"无尽竞速", L"限时竞速", L"竞速人机", L"Hacknet 攻防", L"Hacknet 混战"};
    static const char* modeIds[] = {"endless", "timed", "racebot", "hack", "melee"};
    static const wchar_t* langNames[] = {L"混合", L"JavaScript", L"Python", L"Rust", L"C++", L"SQL", L"Bash", L"Hacknet", L"CSS", L"HTML"};
    static const char* langIds[] = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "hacknet", "css", "html"};
    lobbyMode_ = std::max(0, std::min(4, lobbyMode_));
    lobbyLang_ = std::max(0, std::min(9, lobbyLang_));

    r_.text(L"模式", rx + 24, ry + 96, 100, 24, r_.tiny(), MUTED);
    btnLobbyMode_[0] = rx + 24; btnLobbyMode_[1] = ry + 122; btnLobbyMode_[2] = rw - 48; btnLobbyMode_[3] = 46;
    r_.roundRect(btnLobbyMode_[0], btnLobbyMode_[1], btnLobbyMode_[2], 46, 8, PANEL2, LINE);
    r_.text(modeNames[lobbyMode_], btnLobbyMode_[0] + 16, btnLobbyMode_[1], btnLobbyMode_[2] - 32, 46, r_.small(), TEXT,
            DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"▼", btnLobbyMode_[0] + btnLobbyMode_[2] - 42, btnLobbyMode_[1], 30, 46, r_.tiny(), CYAN,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    r_.text(L"挑战语言", rx + 24, ry + 184, 160, 24, r_.tiny(), MUTED);
    btnLobbyLang_[0] = rx + 24; btnLobbyLang_[1] = ry + 210; btnLobbyLang_[2] = rw - 48; btnLobbyLang_[3] = 46;
    r_.roundRect(btnLobbyLang_[0], btnLobbyLang_[1], btnLobbyLang_[2], 46, 8, PANEL2, LINE);
    r_.text(langNames[lobbyLang_], btnLobbyLang_[0] + 16, btnLobbyLang_[1], btnLobbyLang_[2] - 32, 46, r_.small(), TEXT,
            DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"▼", btnLobbyLang_[0] + btnLobbyLang_[2] - 42, btnLobbyLang_[1], 30, 46, r_.tiny(), CYAN,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    r_.text(L"AI 数量", rx + 24, ry + 272, 140, 24, r_.tiny(), MUTED);
    btnLobbyAi_[0] = rx + 24; btnLobbyAi_[1] = ry + 298; btnLobbyAi_[2] = rw - 48; btnLobbyAi_[3] = 46;
    r_.roundRect(btnLobbyAi_[0], btnLobbyAi_[1], btnLobbyAi_[2], 46, 8, PANEL2, LINE);
    r_.text(std::to_wstring(lobbyAi_), btnLobbyAi_[0] + 16, btnLobbyAi_[1], btnLobbyAi_[2] - 32, 46, r_.small(), TEXT,
            DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    r_.text(L"阵营（联机）", rx + 24, ry + 358, 160, 24, r_.tiny(), MUTED);
    btnLobbyFaction_[0] = rx + 24; btnLobbyFaction_[1] = ry + 384; btnLobbyFaction_[2] = rw - 48; btnLobbyFaction_[3] = 46;
    r_.roundRect(btnLobbyFaction_[0], btnLobbyFaction_[1], btnLobbyFaction_[2], 46, 8, PANEL2, LINE);
    std::wstring fs = lobbyFactions_ == 0 ? L"不组阵营（AI 同阵营）" : std::to_wstring(lobbyFactions_) + L" 阵营（AI 同阵营）";
    r_.text(fs, btnLobbyFaction_[0] + 16, btnLobbyFaction_[1], btnLobbyFaction_[2] - 32, 46, r_.small(), TEXT,
            DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    btnLobbyPractice_[0] = rx + 24; btnLobbyPractice_[1] = ry + 446; btnLobbyPractice_[2] = rw - 48; btnLobbyPractice_[3] = 38;
    r_.roundRect(btnLobbyPractice_[0], btnLobbyPractice_[1], btnLobbyPractice_[2], 38, 8,
                 lobbyPractice_ ? C(0.08f, 0.20f, 0.27f) : PANEL2, lobbyPractice_ ? CYAN : LINE);
    r_.text((lobbyPractice_ ? L"☑ " : L"☐ ") + std::wstring(L"AI 陪练（仅无尽）"),
            rx + 40, ry + 446, rw - 80, 38, r_.small(), lobbyPractice_ ? TEXT : MUTED);

    btnLobbyCreate_[0] = rx + 24; btnLobbyCreate_[1] = ry + 500; btnLobbyCreate_[2] = rw - 48; btnLobbyCreate_[3] = 48;
    r_.roundRect(btnLobbyCreate_[0], btnLobbyCreate_[1], btnLobbyCreate_[2], 48, 10, PANEL2, CYAN);
    r_.text(L"创建并进入", btnLobbyCreate_[0], btnLobbyCreate_[1], btnLobbyCreate_[2], 48, r_.ui(), TEXT,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"房间名：" + W(lobbyName_ + " 的房间"), rx + 24, ry + 556, rw - 48, 24, r_.tiny(), DIM);
    r_.text(L"竞速、HK 攻防、HK 混战都从这里创建。", rx + 24, ry + 582, rw - 48, 24, r_.tiny(), DIM);

    if (lobbyDropdown_ >= 0) {
        bool modeDrop = lobbyDropdown_ == 0;
        float* anchor = modeDrop ? btnLobbyMode_ : btnLobbyLang_;
        int count = modeDrop ? 5 : 10;
        float dh = 38;
        float dy = anchor[1] + anchor[3] + 4;
        r_.roundRect(anchor[0], dy, anchor[2], count * dh + 8, 8, C(0.045f, 0.07f, 0.11f, 1.0f), CYAN);
        for (int i = 0; i < count; i++) {
            float oy = dy + 4 + i * dh;
            lobbyDropRects_[i][0] = anchor[0] + 4;
            lobbyDropRects_[i][1] = oy;
            lobbyDropRects_[i][2] = anchor[2] - 8;
            lobbyDropRects_[i][3] = dh;
            bool selected = modeDrop ? lobbyMode_ == i : lobbyLang_ == i;
            bool hover = mouseX_ >= lobbyDropRects_[i][0] && mouseX_ <= lobbyDropRects_[i][0] + lobbyDropRects_[i][2] &&
                         mouseY_ >= oy && mouseY_ <= oy + dh;
            if (selected || hover) {
                r_.roundRect(lobbyDropRects_[i][0], oy, lobbyDropRects_[i][2], dh, 5,
                             selected ? C(0.08f, 0.20f, 0.27f) : C(0.07f, 0.11f, 0.17f), selected ? CYAN : LINE);
            }
            r_.text(modeDrop ? modeNames[i] : langNames[i], lobbyDropRects_[i][0] + 14, oy,
                    lobbyDropRects_[i][2] - 28, dh, r_.small(), selected ? TEXT : MUTED,
                    DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        }
    }
}

void App::lobbyClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    if (lobbyDropdown_ >= 0) {
        int count = lobbyDropdown_ == 0 ? 5 : 10;
        for (int i = 0; i < count; i++) {
            if (hit(lobbyDropRects_[i])) {
                if (lobbyDropdown_ == 0) lobbyMode_ = i;
                else lobbyLang_ = i;
                lobbyDropdown_ = -1;
                return;
            }
        }
        lobbyDropdown_ = -1;
        return;
    }
    for (int i = 0; i < (int)rooms_.size() && i < 7; i++) {
        if (hit(roomRows_[i])) {
            lobbyNet_.sendLine("JOIN|" + std::to_string(rooms_[i].id));
            return;
        }
    }
    if (hit(btnLobbyMode_)) { lobbyDropdown_ = 0; return; }
    if (hit(btnLobbyLang_)) { lobbyDropdown_ = 1; return; }
    if (hit(btnLobbyAi_)) { lobbyAi_ = lobbyAi_ >= 8 ? 1 : lobbyAi_ + 1; return; }
    if (hit(btnLobbyFaction_)) { lobbyFactions_ = lobbyFactions_ == 0 ? 2 : lobbyFactions_ == 2 ? 3 : 0; return; }
    if (hit(btnLobbyPractice_)) { lobbyPractice_ = !lobbyPractice_; return; }
    if (hit(btnLobbyCreate_)) {
        static const char* modeIds[] = {"endless", "timed", "racebot", "hack", "melee"};
        static const char* langIds[] = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "hacknet", "css", "html"};
        std::string m = modeIds[lobbyMode_];
        int ai = m == "melee" ? lobbyAi_ : (m == "hack" ? 1 : 0);
        int fac = m == "melee" ? lobbyFactions_ : 0;
        lobbyNet_.sendLine("CREATE|" + b64encode(lobbyName_ + " 的房间") + "|" +
                           m + "|" + langIds[lobbyLang_] + "|" +
                           (lobbyPractice_ ? "1" : "0") + "|8|" +
                           std::to_string(ai) + "|" + std::to_string(fac));
        return;
    }
}

void App::drawRoom() {
    float w = r_.width(), h = r_.height();
    drawHeader(L"房间 / ROOM", roomStatus_ == "playing" ? L"PLAYING" : roomStatus_ == "results" ? L"RESULTS" : L"LOBBY");
    r_.text(roomName_.empty() ? L"房间" : roomName_, 60, 104, w - 300, 46, r_.h1(), TEXT);
    r_.text(modeLabel(roomMode_) + L" · " + langLabel(roomLang_) + (roomPractice_ ? L" · AI 陪练" : L""),
            62, 154, w - 320, 26, r_.small(), CYAN);
    r_.text(L"邀请：" + W(lobbyIp_ + ":3211"), w - 380, 110, 320, 26, r_.tiny(), MUTED,
            DWRITE_TEXT_ALIGNMENT_TRAILING);

    float lx = 60, ly = 206, lw = w * 0.62f;
    r_.roundRect(lx, ly, lw, 470, 16, PANEL, LINE);
    r_.text(L"玩家 " + std::to_wstring(roomPlayers_.size()) + L"/8", lx + 24, ly + 18, 240, 26, r_.tiny(), CYAN);
    for (int i = 0; i < (int)roomPlayers_.size(); i++) {
        float py = ly + 58 + i * 44;
        r_.roundRect(lx + 20, py, lw - 40, 36, 7, PANEL2, LINE);
        r_.text(roomPlayers_[i].name, lx + 36, py, lw - 160, 36, r_.small(), TEXT,
                DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        if (roomPlayers_[i].host) {
            r_.text(L"房主", lx + lw - 100, py, 60, 36, r_.tiny(), AMBER,
                    DWRITE_TEXT_ALIGNMENT_TRAILING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        }
        if (roomMode_ == "melee") {
            std::wstring tag = roomPlayers_[i].faction == "0" || roomPlayers_[i].faction.empty()
                ? L"未标记" : L"阵营 " + W(roomPlayers_[i].faction);
            r_.text(tag, lx + lw - 190, py, 100, 36, r_.tiny(),
                    roomPlayers_[i].faction == "0" ? DIM : CYAN,
                    DWRITE_TEXT_ALIGNMENT_TRAILING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        }
    }

    float rx = lx + lw + 18, rw = w - rx - 60;
    r_.roundRect(rx, ly, rw, 470, 16, PANEL, LINE);
    r_.text(L"对局设置", rx + 24, ly + 18, 220, 26, r_.tiny(), CYAN);
    r_.text(L"模式  " + modeLabel(roomMode_) +
            (roomMode_ == "melee" ? L"  ·  AI " + std::to_wstring(roomAi_) + L"  ·  " +
                (roomFactions_ ? std::to_wstring(roomFactions_) + L" 阵营" : L"AI 同阵营") : L""),
            rx + 24, ly + 62, rw - 48, 24, r_.small(), MUTED);
    r_.text(L"语言  " + langLabel(roomLang_), rx + 24, ly + 94, rw - 48, 24, r_.small(), MUTED);
    r_.text(L"状态  " + W(roomStatus_), rx + 24, ly + 126, rw - 48, 24, r_.small(), MUTED);
    r_.text(L"玩法提示", rx + 24, ly + 174, 220, 26, r_.tiny(), CYAN);
    r_.text(roomMode_ == "endless" ? L"无尽竞速：完成当前代码即获胜。"
           : roomMode_ == "timed" ? L"限时竞速：3 分钟倒计时。"
           : roomMode_ == "hack" ? L"Hacknet 攻防：scan / probe / crack / porthack。"
           : roomMode_ == "melee" ? L"Hacknet 混战：多玩家并行渗透，默认 3 AI。"
           : L"竞速人机：与 大肥鱼 同场，先完成者获胜。",
           rx + 24, ly + 204, rw - 48, 80, r_.small(), MUTED);

    if (roomMode_ == "melee") {
        std::string mine = "0";
        for (auto& rp : roomPlayers_) if (rp.id == myId_) mine = rp.faction.empty() ? "0" : rp.faction;
        btnRoomFaction_[0] = rx + 24; btnRoomFaction_[1] = ly + 286; btnRoomFaction_[2] = 240; btnRoomFaction_[3] = 36;
        r_.roundRect(btnRoomFaction_[0], btnRoomFaction_[1], 240, 36, 8, PANEL2, LINE);
        r_.text(L"我的阵营：" + (mine == "0" ? std::wstring(L"未标记") : std::wstring(L"F") + W(mine)),
                btnRoomFaction_[0], btnRoomFaction_[1], 240, 36, r_.tiny(), mine == "0" ? DIM : CYAN,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        r_.text(L"所有 AI 属于同一阵营", rx + 280, ly + 286, 260, 36, r_.tiny(), MUTED);
    }
    btnRoomStart_[0] = rx + 24; btnRoomStart_[1] = ly + 330; btnRoomStart_[2] = rw - 48; btnRoomStart_[3] = 50;
    btnRoomLeave_[0] = rx + 24; btnRoomLeave_[1] = ly + 394; btnRoomLeave_[2] = 180; btnRoomLeave_[3] = 44;
    btnRoomRestart_[0] = rx + 220; btnRoomRestart_[1] = ly + 394; btnRoomRestart_[2] = 180; btnRoomRestart_[3] = 44;
    bool isHost = myId_ == roomHostId_;
    if (roomStatus_ == "idle") {
        r_.roundRect(btnRoomStart_[0], btnRoomStart_[1], btnRoomStart_[2], 50, 10,
                     isHost ? C(0.10f, 0.25f, 0.32f) : PANEL2, isHost ? CYAN : LINE);
        r_.text(isHost ? L"开始游戏" : L"等待房主开始", btnRoomStart_[0], btnRoomStart_[1], btnRoomStart_[2], 50,
                r_.ui(), isHost ? TEXT : DIM, DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    } else if (roomStatus_ == "results") {
        r_.text(L"本局结束，可投票重开", rx + 24, ly + 290, rw - 48, 30, r_.small(), LIME);
        r_.roundRect(btnRoomRestart_[0], btnRoomRestart_[1], 180, 44, 8, PANEL2, LINE);
        r_.text(L"准备重开", btnRoomRestart_[0], btnRoomRestart_[1], 180, 44, r_.tiny(), MUTED,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    } else {
        r_.text(L"游戏进行中…", rx + 24, ly + 300, rw - 48, 30, r_.small(), AMBER);
    }
    r_.roundRect(btnRoomLeave_[0], btnRoomLeave_[1], 180, 44, 8, PANEL, LINE);
    r_.text(L"离开房间", btnRoomLeave_[0], btnRoomLeave_[1], 180, 44, r_.tiny(), MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
}

void App::roomClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    if (roomMode_ == "melee" && roomFactions_ > 0 && hit(btnRoomFaction_)) {
        std::string mine = "0";
        for (auto& rp : roomPlayers_) if (rp.id == myId_) mine = rp.faction.empty() ? "0" : rp.faction;
        int next = (std::stoi(mine) + 1) % (roomFactions_ + 1);
        lobbyNet_.sendLine("FACTION|" + std::to_string(next));
        return;
    }
    if (hit(btnRoomLeave_)) {
        leaveLobbyRoom();
    } else if (hit(btnRoomStart_) && myId_ == roomHostId_ && roomStatus_ == "idle") {
        lobbyNet_.sendLine("START");
    } else if (hit(btnRoomRestart_) && roomStatus_ == "results") {
        lobbyNet_.sendLine("RESTART");
    }
}

D2D1_COLOR_F App::themeBg() const {
    switch (theme_) {
        case 1: return C(0.035f, 0.020f, 0.055f);
        case 2: return C(0.020f, 0.045f, 0.030f);
        case 3: return C(0.055f, 0.040f, 0.020f);
        case 4: return C(0.0f, 0.0f, 0.0f);
        default: return C(0.020f, 0.030f, 0.050f);
    }
}

D2D1_COLOR_F App::themeAccent() const {
    switch (theme_) {
        case 1: return PINK;
        case 2: return LIME;
        case 3: return AMBER;
        default: return CYAN;
    }
}

void App::drawCursor() {
    if (mouseX_ < 0 || mouseY_ < 0 || mouseX_ > r_.width() || mouseY_ > r_.height()) return;
    D2D1_COLOR_F c = themeAccent();
    if (cursor_ == 0) {
        r_.roundRect(mouseX_ - 4, mouseY_ - 4, 8, 8, 4, c, TEXT);
    } else if (cursor_ == 1) {
        r_.fillRect(mouseX_ - 8, mouseY_ - 1, 16, 2, c);
        r_.fillRect(mouseX_ - 1, mouseY_ - 8, 2, 16, c);
    } else {
        r_.roundRect(mouseX_ - 8, mouseY_ - 4, 14, 8, 4, c, TEXT);
        r_.fillRect(mouseX_ + 6, mouseY_ - 5, 6, 3, c);
        r_.fillRect(mouseX_ + 6, mouseY_ + 2, 6, 3, c);
    }
}

void App::drawTheme() {
    float w = r_.width();
    r_.text(L"外观 / APPEARANCE", 60, 64, w - 120, 52, r_.h1(), TEXT);
    r_.text(L"迷你自定义：背景、界面强调色、软件内鼠标指针", 62, 126, w - 124, 28, r_.small(), MUTED);
    const wchar_t* names[5] = {L"深海蓝", L"暗紫", L"墨绿", L"暖棕", L"纯黑"};
    D2D1_COLOR_F colors[5] = {C(0.02f, 0.03f, 0.05f), C(0.035f, 0.02f, 0.055f),
                              C(0.02f, 0.045f, 0.03f), C(0.055f, 0.04f, 0.02f),
                              C(0.0f, 0.0f, 0.0f)};
    for (int i = 0; i < 5; i++) {
        float x = 60 + i * 150, y = 200;
        bgRects_[i][0] = x; bgRects_[i][1] = y; bgRects_[i][2] = 138; bgRects_[i][3] = 82;
        r_.roundRect(x, y, 138, 82, 10, colors[i], theme_ == i ? themeAccent() : LINE);
        r_.text(names[i], x, y, 138, 82, r_.small(), i == 4 ? CYAN : TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    }
    r_.text(L"鼠标指针", 60, 320, 200, 28, r_.ui(), CYAN);
    const wchar_t* cursors[3] = {L"圆点", L"十字", L"大肥鱼"};
    for (int i = 0; i < 3; i++) {
        float x = 60 + i * 180, y = 356;
        r_.roundRect(x, y, 150, 46, 9, cursor_ == i ? C(0.08f, 0.13f, 0.20f) : PANEL2,
                     cursor_ == i ? themeAccent() : LINE);
        r_.text(cursors[i], x, y, 150, 46, r_.small(), cursor_ == i ? themeAccent() : TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    }
    r_.text(L"指针绘制在音乐播放器代码内；设置会保存到 theme.txt。", 60, 430, w - 120, 26, r_.tiny(), DIM);
    r_.text(L"ESC 返回", 60, 470, 200, 24, r_.tiny(), DIM);
}

void App::themeClick(float x, float y) {
    for (int i = 0; i < 5; i++) {
        if (x >= bgRects_[i][0] && x <= bgRects_[i][0] + bgRects_[i][2] &&
            y >= bgRects_[i][1] && y <= bgRects_[i][1] + bgRects_[i][3]) {
            theme_ = i;
            std::ofstream f("theme.txt");
            f << theme_ << " " << cursor_;
            return;
        }
    }
    for (int i = 0; i < 3; i++) {
        float bx = 60 + i * 180, by = 356;
        if (x >= bx && x <= bx + 150 && y >= by && y <= by + 46) {
            cursor_ = i;
            std::ofstream f("theme.txt");
            f << theme_ << " " << cursor_;
            return;
        }
    }
}

void App::drawLang() {
    float w = r_.width();
    r_.text(L"Choose UI language", 60, 70, w - 120, 56, r_.h1(), TEXT);
    r_.text(L"选择界面语言 · 初回は表示言語を選択", 62, 132, w - 124, 28, r_.small(), CYAN);
    const wchar_t* names[6] = {
        L"简体中文", L"English", L"日本語", L"한국어", L"Español", L"Français"
    };
    float left = 60, top = 210, cw = (w - 120 - 16) / 2, ch = 74;
    for (int i = 0; i < 6; i++) {
        int col = i % 2, row = i / 2;
        float x = left + col * (cw + 16), y = top + row * (ch + 14);
        uiLangRects_[i][0] = x; uiLangRects_[i][1] = y; uiLangRects_[i][2] = cw; uiLangRects_[i][3] = ch;
        bool hover = mouseX_ >= x && mouseX_ <= x + cw && mouseY_ >= y && mouseY_ <= y + ch;
        r_.roundRect(x, y, cw, ch, 12, hover ? C(0.08f, 0.13f, 0.20f) : PANEL, hover ? CYAN : LINE);
        r_.text(names[i], x, y, cw, ch, r_.h2(), hover ? CYAN : TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    }
    r_.text(L"选择后保存在本机，可在主界面 ⚙ 设置中再次修改。", 60, 580, w - 120, 28, r_.tiny(), DIM);
    btnTheme_[0] = 60; btnTheme_[1] = 510; btnTheme_[2] = 260; btnTheme_[3] = 44;
    r_.roundRect(btnTheme_[0], btnTheme_[1], 260, 44, 9, PANEL2, LINE);
    r_.text(L"外观 / 自定义背景与指针", btnTheme_[0], btnTheme_[1], 260, 44, r_.small(), TEXT,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
}

void App::langClick(float x, float y) {
    if (x >= btnTheme_[0] && x <= btnTheme_[0] + btnTheme_[2] &&
        y >= btnTheme_[1] && y <= btnTheme_[1] + btnTheme_[3]) {
        screen_ = Screen::Theme;
        return;
    }
    for (int i = 0; i < 6; i++) {
        if (x >= uiLangRects_[i][0] && x <= uiLangRects_[i][0] + uiLangRects_[i][2] &&
            y >= uiLangRects_[i][1] && y <= uiLangRects_[i][1] + uiLangRects_[i][3]) {
            uiLang_ = i;
            std::ofstream f("lang.txt");
            f << i;
            screen_ = Screen::Menu;
            return;
        }
    }
}

void App::drawMenu() {
    float w = r_.width(), h = r_.height();
    auto T = [&](const wchar_t* zh, const wchar_t* en, const wchar_t* ja,
                 const wchar_t* ko, const wchar_t* es, const wchar_t* fr) -> std::wstring {
        const wchar_t* a[6] = {zh, en, ja, ko, es, fr};
        int i = (uiLang_ >= 0 && uiLang_ < 6) ? uiLang_ : 0;
        return a[i];
    };
    r_.text(T(L"代码打字王", L"Code Typing King", L"コードタイピング王", L"코드 타이핑 왕", L"Code Typing King", L"Code Typing King"),
            60, 48, w - 120, 64, r_.h1(), TEXT);
    r_.text(T(L"Hacknet 联机 · 代码打字竞速", L"Hacknet LAN · typing races",
              L"Hacknet 対戦 · タイピングレース", L"Hacknet 대전 · 타자 경주",
              L"Hacknet LAN · carreras de mecanografía", L"Hacknet LAN · courses de frappe"),
            62, 112, w - 120, 30, r_.small(), CYAN);
    r_.text(T(L"选择模式", L"Challenges", L"チャレンジ", L"챌린지", L"Desafíos", L"Défis"),
            60, 168, 300, 36, r_.h2(), TEXT);
    r_.text(W(status_), w - 520, 176, 460, 28, r_.tiny(), net_.connected() ? LIME : PINK,
            DWRITE_TEXT_ALIGNMENT_TRAILING);

    btnLang_[0] = w - 820; btnLang_[1] = 20; btnLang_[2] = 190; btnLang_[3] = 32;
    bool langHover = mouseX_ >= btnLang_[0] && mouseX_ <= btnLang_[0] + 190 && mouseY_ >= 20 && mouseY_ <= 52;
    r_.roundRect(btnLang_[0], 20, 190, 32, 8, langHover ? C(0.08f, 0.14f, 0.20f) : C(0.05f, 0.08f, 0.13f), AMBER);
    r_.text(T(L"⚙ 设置 / 语言", L"⚙ Settings / Language", L"⚙ 設定 / 言語", L"⚙ 설정 / 언어",
              L"⚙ Ajustes / Idioma", L"⚙ Réglages / Langue"),
            btnLang_[0], 20, 190, 32, r_.tiny(), AMBER,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    btnLobby_[0] = w - 610; btnLobby_[1] = 20; btnLobby_[2] = 190; btnLobby_[3] = 32;
    bool lobHover = mouseX_ >= btnLobby_[0] && mouseX_ <= btnLobby_[0] + 190 && mouseY_ >= 20 && mouseY_ <= 52;
    r_.roundRect(btnLobby_[0], 20, 190, 32, 8, lobHover ? C(0.08f, 0.14f, 0.20f) : C(0.05f, 0.08f, 0.13f), CYAN);
    r_.text(T(L"联机大厅", L"Online lobby", L"オンラインロビー", L"온라인 로비", L"Sala en línea", L"Salon en ligne"),
            btnLobby_[0], 20, 190, 32, r_.tiny(), CYAN,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    cards_.clear();
    float left = 60, top = 208, gap = 12;
    float cw = (w - left * 2 - gap) / 2;
    float ch = 90;
    struct Def { const char* mode; std::wstring title; std::wstring sub; D2D1_COLOR_F color; };
    Def defs[] = {
        {"race_menu", T(L"竞速挑战", L"Race challenges", L"競速チャレンジ", L"레이스 챌린지", L"Desafíos de carrera", L"Défis de course"),
         T(L"无尽 / 限时 / 竞速人机 / AI 陪练", L"Endless / timed / vs AI / practice", L"エンドレス / タイム / AI レース / 練習",
           L"무한 / 시간 제한 / AI 레이스 / 연습", L"Infinito / contrarreloj / vs IA / práctica", L"Sans fin / chrono / vs IA / entraînement"), CYAN},
        {"melee_setup", T(L"Hacknet 混战", L"Hacknet melee", L"Hacknet 乱戦", L"Hacknet 난전", L"Melee Hacknet", L"Mêlée Hacknet"),
         T(L"AI 数量 / 阵营可调", L"Adjust AI count and factions", L"AI 数と陣営を調整", L"AI 수와 진영 조정",
           L"Ajustar IA y facciones", L"Régler IA et factions"), PINK},
        {"hack", T(L"Hacknet 攻防", L"Hacknet battle", L"Hacknet 攻防", L"Hacknet 공방", L"Batalla Hacknet", L"Bataille Hacknet"),
         T(L"scan / probe / crack / porthack", L"scan / probe / crack / porthack", L"scan / probe / crack / porthack",
           L"scan / probe / crack / porthack", L"scan / probe / crack / porthack", L"scan / probe / crack / porthack"), PURPLE},
        {"music", T(L"本地音乐", L"Local music", L"ローカル音楽", L"로컬 음악", L"Música local", L"Musique locale"),
         T(L"选择本地音频播放", L"Play local audio", L"ローカル音声を再生", L"로컬 오디오 재생", L"Reproducir audio local", L"Lire un audio local"), LIME},
        {"exit", T(L"退出游戏", L"Exit", L"終了", L"종료", L"Salir", L"Quitter"),
         T(L"关闭游戏", L"Close game and Python host", L"ゲームと Python ホストを終了",
           L"게임과 Python 호스트 종료", L"Cerrar el juego y el host Python", L"Fermer le jeu et l’hôte Python"), DIM},
    };
    for (int i = 0; i < 5; i++) {
        int col = i % 2, row = i / 2;
        Card c;
        c.x = left + col * (cw + gap);
        c.y = top + row * (ch + gap);
        c.w = cw;
        c.h = ch;
        c.mode = defs[i].mode;
        c.title = defs[i].title;
        c.sub = defs[i].sub;
        c.accent = defs[i].color;
        cards_.push_back(c);
        bool hover = mouseX_ >= c.x && mouseX_ <= c.x + c.w && mouseY_ >= c.y && mouseY_ <= c.y + c.h;
        r_.roundRect(c.x, c.y, c.w, c.h, 12,
                     hover ? C(0.085f, 0.12f, 0.19f) : PANEL,
                     hover ? c.accent : LINE);
        r_.fillRect(c.x, c.y, 4, c.h, c.accent);
        r_.text(c.title, c.x + 22, c.y + 14, c.w - 40, 30, r_.ui(), TEXT);
        r_.text(c.sub, c.x + 22, c.y + 48, c.w - 40, 34, r_.tiny(), MUTED);
        r_.text(c.mode == "exit" ? L"ESC" : c.mode == "music" ? L"M" : L"ENTER",
                c.x + c.w - 66, c.y + 14, 50, 22, r_.tiny(), DIM, DWRITE_TEXT_ALIGNMENT_TRAILING);
    }
    r_.text(L"提示：竞速直接键盘输入；Hacknet 终端输入 help；混战可设置 AI 数量/阵营；M 键本地音乐。",
            60, h - 44, w - 120, 26, r_.tiny(), DIM);
}

int matchedPrefix(const std::wstring& text, const std::wstring& typed) {
    size_t i = 0;
    while (i < typed.size() && i < text.size() && typed[i] == text[i]) i++;
    return (int)i;
}

void App::drawRaceMenu() {
    float w = r_.width();
    r_.text(L"竞速挑战 / RACE", 60, 64, w - 120, 52, r_.h1(), TEXT);
    r_.text(L"选择玩法后进入语言选项页", 62, 128, w - 124, 28, r_.small(), MUTED);
    struct Def { const char* mode; const wchar_t* title; const wchar_t* sub; D2D1_COLOR_F color; };
    Def defs[] = {
        {"endless", L"无尽竞速", L"无总时长，完成即休息", CYAN},
        {"timed", L"限时竞速", L"3 分钟倒计时", AMBER},
        {"racebot", L"竞速人机", L"1v1 大肥鱼，真人节奏与失误", PURPLE},
        {"practice", L"AI 陪练", L"同步敲代码，不计胜负", LIME},
    };
    cards_.clear();
    float left = 60, top = 200, gap = 14, cw = (w - 120 - gap) / 2, ch = 110;
    for (int i = 0; i < 4; i++) {
        int col = i % 2, row = i / 2;
        Card c;
        c.x = left + col * (cw + gap); c.y = top + row * (ch + gap);
        c.w = cw; c.h = ch; c.mode = defs[i].mode;
        c.title = defs[i].title; c.sub = defs[i].sub; c.accent = defs[i].color;
        cards_.push_back(c);
        bool hover = mouseX_ >= c.x && mouseX_ <= c.x + c.w && mouseY_ >= c.y && mouseY_ <= c.y + c.h;
        r_.roundRect(c.x, c.y, c.w, c.h, 12, hover ? C(0.08f, 0.13f, 0.20f) : PANEL, hover ? c.accent : LINE);
        r_.fillRect(c.x, c.y, 4, c.h, c.accent);
        r_.text(c.title, c.x + 22, c.y + 16, c.w - 40, 32, r_.ui(), TEXT);
        r_.text(c.sub, c.x + 22, c.y + 56, c.w - 40, 30, r_.tiny(), MUTED);
    }
    r_.text(L"ESC 返回主页", 60, 470, w - 120, 24, r_.tiny(), DIM);
}

void App::raceMenuClick(float x, float y) {
    for (auto& c : cards_) {
        if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
            pendingMode_ = c.mode == "practice" ? "endless" : c.mode;
            pendingPractice_ = c.mode == "practice";
            setupPractice_ = false;
            screen_ = Screen::Options;
            return;
        }
    }
}

void App::drawOptions() {
    float w = r_.width(), h = r_.height();
    r_.text(L"竞速挑战 / RACE", 60, 64, w - 120, 52, r_.h1(), TEXT);
    std::wstring mode = pendingMode_ == "timed" ? L"限时竞速" :
        pendingMode_ == "racebot" ? L"竞速人机" :
        pendingPractice_ ? L"无尽 + AI 陪练" : L"无尽竞速";
    r_.text(mode, 62, 122, w - 124, 36, r_.h2(), CYAN);
    r_.text(L"选择代码语言，然后开始；不再经过旧配置页。", 62, 166, w - 124, 26, r_.small(), MUTED);

    static const wchar_t* names[10] = {L"混合", L"JavaScript", L"Python", L"Rust", L"C++", L"SQL", L"Bash", L"Hacknet", L"CSS", L"HTML"};
    static const char* ids[10] = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "hacknet", "css", "html"};
    float left = 60, top = 220, bw = (w - 120 - 48) / 5, bh = 64;
    for (int i = 0; i < 10; i++) {
        int col = i % 5, row = i / 5;
        float x = left + col * (bw + 12), y = top + row * (bh + 12);
        langRects_[i][0] = x; langRects_[i][1] = y; langRects_[i][2] = bw; langRects_[i][3] = bh;
        bool selected = setupLang_ == ids[i];
        bool hover = mouseX_ >= x && mouseX_ <= x + bw && mouseY_ >= y && mouseY_ <= y + bh;
        r_.roundRect(x, y, bw, bh, 10, selected || hover ? C(0.08f, 0.13f, 0.20f) : PANEL, selected ? CYAN : LINE);
        r_.text(names[i], x, y, bw, bh, r_.ui(), selected ? CYAN : TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    }
    r_.text(L"难度", 60, 378, 140, 24, r_.tiny(), MUTED);
    static const wchar_t* diffNames[3] = {L"简单", L"中等", L"困难"};
    static const char* diffIds[3] = {"easy", "medium", "hard"};
    for (int i = 0; i < 3; i++) {
        float x = 60 + i * 176, y = 406;
        diffRects_[i][0] = x; diffRects_[i][1] = y; diffRects_[i][2] = 160; diffRects_[i][3] = 44;
        bool sel = setupDiff_ == diffIds[i];
        bool hov = mouseX_ >= x && mouseX_ <= x + 160 && mouseY_ >= y && mouseY_ <= y + 44;
        r_.roundRect(x, y, 160, 44, 9, sel || hov ? C(0.08f, 0.16f, 0.22f) : PANEL2, sel ? CYAN : LINE);
        r_.text(diffNames[i], x, y, 160, 44, r_.small(), sel ? CYAN : TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    }
    btnMeleeStart_[0] = 60; btnMeleeStart_[1] = 480;
    btnMeleeStart_[2] = 300; btnMeleeStart_[3] = 52;
    btnMeleeBack_[0] = 380; btnMeleeBack_[1] = btnMeleeStart_[1];
    btnMeleeBack_[2] = 180; btnMeleeBack_[3] = 52;
    r_.roundRect(btnMeleeStart_[0], btnMeleeStart_[1], 300, 52, 10, LIME, LIME);
    r_.text(L"开始挑战", btnMeleeStart_[0], btnMeleeStart_[1], 300, 52, r_.ui(), C(0.02f, 0.08f, 0.04f),
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.roundRect(btnMeleeBack_[0], btnMeleeBack_[1], 180, 52, 10, PANEL, LINE);
    r_.text(L"返回", btnMeleeBack_[0], btnMeleeBack_[1], 180, 52, r_.ui(), MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"ESC 返回；Hacknet 使用独立模块。", 60, h - 44, w - 120, 24, r_.tiny(), DIM);
}

void App::optionsClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    static const char* ids[10] = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "hacknet", "css", "html"};
    for (int i = 0; i < 10; i++) {
        if (x >= langRects_[i][0] && x <= langRects_[i][0] + langRects_[i][2] &&
            y >= langRects_[i][1] && y <= langRects_[i][1] + langRects_[i][3]) {
            setupLang_ = ids[i];
            return;
        }
    }
    static const char* diffIds[3] = {"easy", "medium", "hard"};
    for (int i = 0; i < 3; i++) {
        if (x >= diffRects_[i][0] && x <= diffRects_[i][0] + diffRects_[i][2] &&
            y >= diffRects_[i][1] && y <= diffRects_[i][1] + diffRects_[i][3]) {
            setupDiff_ = diffIds[i];
            lastDiff_ = setupDiff_;
            return;
        }
    }
    if (hit(btnMeleeBack_)) { screen_ = Screen::Menu; return; }
    if (hit(btnMeleeStart_)) {
        setupMode_ = pendingMode_;
        setupPractice_ = pendingPractice_;
        status_ = "正在进入…";
        startSetup();
    }
}

void App::drawMelee() {
    float w = r_.width();
    r_.text(L"Hacknet 混战 / MELEE", 60, 64, w - 120, 52, r_.h1(), TEXT);
    r_.text(L"本地混战：1 名玩家 + AI；联机混战在联机大厅创建", 62, 128, w - 124, 30, r_.small(), MUTED);
    r_.text(L"AI 数量", 62, 230, 200, 30, r_.ui(), CYAN);
    r_.text(std::to_wstring(meleeBots_), 300, 214, 80, 54, r_.h1(), TEXT, DWRITE_TEXT_ALIGNMENT_CENTER);
    btnMinus_[0] = 410; btnMinus_[1] = 224; btnMinus_[2] = 64; btnMinus_[3] = 48;
    btnPlus_[0] = 486; btnPlus_[1] = 224; btnPlus_[2] = 64; btnPlus_[3] = 48;
    r_.roundRect(btnMinus_[0], btnMinus_[1], 64, 48, 9, PANEL, LINE);
    r_.text(L"−", btnMinus_[0], btnMinus_[1], 64, 48, r_.h2(), TEXT, DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.roundRect(btnPlus_[0], btnPlus_[1], 64, 48, 9, PANEL, LINE);
    r_.text(L"+", btnPlus_[0], btnPlus_[1], 64, 48, r_.h2(), TEXT, DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"阵营", 62, 320, 200, 30, r_.ui(), CYAN);
    r_.text(L"单人混战固定不组阵营", 62, 354, 500, 28, r_.small(), DIM);
    btnMeleeStart_[0] = 62; btnMeleeStart_[1] = 410; btnMeleeStart_[2] = 280; btnMeleeStart_[3] = 52;
    btnMeleeBack_[0] = 360; btnMeleeBack_[1] = 410; btnMeleeBack_[2] = 180; btnMeleeBack_[3] = 52;
    r_.roundRect(btnMeleeStart_[0], btnMeleeStart_[1], 280, 52, 10, PINK, PINK);
    r_.text(L"开始混战", btnMeleeStart_[0], btnMeleeStart_[1], 280, 52, r_.ui(), TEXT,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.roundRect(btnMeleeBack_[0], btnMeleeBack_[1], 180, 52, 10, PANEL, LINE);
    r_.text(L"返回", btnMeleeBack_[0], btnMeleeBack_[1], 180, 52, r_.ui(), MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
}

void App::meleeClick(float x, float y) {
    auto hit = [&](float* b) { return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    if (hit(btnMinus_)) { meleeBots_ = std::max(1, meleeBots_ - 1); return; }
    if (hit(btnPlus_)) { meleeBots_ = std::min(8, meleeBots_ + 1); return; }
    if (hit(btnMeleeBack_)) { screen_ = Screen::Menu; return; }
    if (hit(btnMeleeStart_)) {
        setupMode_ = "melee";
        setupLang_ = "hacknet";
        setupPractice_ = false;
        meleeFactions_ = 0;
        status_ = "正在进入…";
        startSetup();
    }
}

void App::drawSetup() {
    float w = r_.width(), h = r_.height();
    bool hackMode = setupMode_ == "hack" || setupMode_ == "melee";
    bool timedMode = setupMode_ == "timed" || setupMode_ == "racebot";
    std::wstring modeTitle =
        setupMode_ == "timed" ? L"限时竞速" :
        setupMode_ == "racebot" ? L"竞速人机" :
        setupMode_ == "hack" ? L"Hacknet 攻防" :
        setupMode_ == "melee" ? L"1v8 混战 · 混战" :
        setupPractice_ ? L"无尽竞速 · AI 陪练" : L"无尽竞速";
    std::wstring tip;
    if (setupMode_ == "endless" && setupPractice_) {
        tip = L"无尽模式 + AI 陪练：大肥鱼 在旁边同步敲同一份代码，不参与胜负；每轮结束 5 秒后自动下一轮。";
    } else if (setupMode_ == "melee") {
        tip = L"Hacknet 混战（测试）：AI 会删除日志和你的数据；玩家复活时间减半；惩罚期间 IP 追踪持续报警最近断开的人机。阵营与 AI 数量需在开始前设置。";
    } else if (setupMode_ == "endless") {
        tip = L"无尽竞速：没有总时长限制，先完整打完同一段代码的人获胜。适合练习与日常对局。";
    } else if (setupMode_ == "timed") {
        tip = L"限时竞速：3 分钟倒计时，仅建议资深玩家和熟练盲打的人尝试；普通玩家建议无尽模式。";
    } else if (setupMode_ == "racebot") {
        tip = L"竞速人机：3 分钟限时，1v1 对战 大肥鱼；AI 会随机停顿、打错再修正，先打完者获胜。";
    } else if (setupMode_ == "hack") {
        tip = L"攻防人机：1v1 Hacknet 渗透。输入 help 查看指令，扫描、破解端口、porthack、下载文件抢分。";
    } else {
        tip = L"没有血条：scan 找节点 → probe 看端口 → 破解 → porthack → download 抢分；3 分钟结束按积分排名。";
    }

    drawHeader(L"进入模块 / BRIEFING", timedMode || setupMode_ == "melee" ? L"NOTICE" : L"SETUP");
    r_.text(L"进入模块", 60, 104, 300, 48, r_.h1(), TEXT);
    r_.text(L"先看提示，再选择语言；Hacknet 固定使用 Hacknet 指令语言。", 62, 156, w - 124, 28, r_.small(), MUTED);

    float leftX = 60, top = 202, leftW = 560, panelH = 600;
    float rightX = 644, rightW = w - rightX - 60;
    r_.roundRect(leftX, top, leftW, panelH, 16, PANEL, LINE);
    r_.roundRect(rightX, top, rightW, panelH, 16, PANEL, LINE);

    // Entry notice / mode rules.
    r_.text(L"模块提示", leftX + 28, top + 22, 220, 26, r_.tiny(), CYAN);
    r_.text(modeTitle, leftX + 28, top + 54, leftW - 56, 42, r_.h2(), TEXT);
    r_.text(tip, leftX + 28, top + 108, leftW - 56, 180, r_.small(), MUTED);
    r_.line(leftX + 28, top + 300, leftX + leftW - 28, top + 300, LINE);
    r_.text(L"操作提示", leftX + 28, top + 320, 220, 24, r_.tiny(), CYAN);
    std::wstring controls = setupMode_ == "hack" || setupMode_ == "melee"
        ? L"终端输入 help；Enter 执行；ESC 返回。混战开始前设置 AI 数量与阵营。"
        : L"直接键盘输入；Enter 换行；Backspace 修正；ESC 返回菜单；底部显示下一键提示。";
    r_.text(controls, leftX + 28, top + 350, leftW - 56, 90, r_.small(), MUTED);

    if (timedMode || setupMode_ == "melee") {
        r_.roundRect(leftX + 28, top + 444, leftW - 56, 92, 10, C(0.16f, 0.05f, 0.08f), PINK);
        r_.text(timedMode ? L"限时竞技专区" : L"测试模式提示", leftX + 44, top + 458, 260, 24, r_.tiny(), PINK);
        r_.text(timedMode ? L"3 分钟总时长，时间到立即结算；建议熟练盲打者进入。"
                          : L"AI 会删除玩家数据/日志；恢复锁定减半；惩罚期间 IP 报警。",
                leftX + 44, top + 486, leftW - 88, 42, r_.tiny(), C(1.0f, 0.82f, 0.88f));
    }

    // Language settings column.
    static const char* ids[] = {"mixed", "js", "python", "rust", "cpp", "sql", "bash", "css", "html"};
    static const wchar_t* labels[] = {L"混合", L"JavaScript", L"Python", L"Rust", L"C++", L"SQL", L"Bash", L"CSS", L"HTML"};
    r_.text(L"语言设置", rightX + 28, top + 22, 240, 26, r_.tiny(), CYAN);
    r_.text(hackMode ? L"Hacknet 固定语言" : L"自由选择当前模式代码语言", rightX + 28, top + 48, rightW - 56, 26, r_.tiny(), DIM);

    float lx = rightX + 28, ly = top + 82, lw = (rightW - 56 - 20) / 3.0f, lh = 48;
    for (int i = 0; i < 9; i++) {
        int col = i % 3, row = i / 3;
        float bx = lx + col * (lw + 10), by = ly + row * (lh + 10);
        uiLangRects_[i][0] = bx; uiLangRects_[i][1] = by; uiLangRects_[i][2] = lw; uiLangRects_[i][3] = lh;
        bool selected = hackMode ? false : setupLang_ == ids[i];
        bool hover = mouseX_ >= bx && mouseX_ <= bx + lw && mouseY_ >= by && mouseY_ <= by + lh;
        D2D1_COLOR_F border = selected ? CYAN : hover && !hackMode ? C(0.45f, 0.70f, 0.9f) : LINE;
        r_.roundRect(bx, by, lw, lh, 8, selected ? C(0.08f, 0.20f, 0.27f) : PANEL2, border);
        r_.text(labels[i], bx, by, lw, lh, r_.small(), hackMode ? DIM : selected ? TEXT : MUTED,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    }
    if (hackMode) {
        r_.text(L"当前：Hacknet（攻防/混战固定，不参与竞速语言）", rightX + 28, top + 262, rightW - 56, 26, r_.tiny(), LIME);
    }

    float sy = top + 310;
    if (setupMode_ == "endless") {
        btnPractice_[0] = rightX + 28; btnPractice_[1] = sy; btnPractice_[2] = rightW - 56; btnPractice_[3] = 44;
        bool ph = mouseX_ >= btnPractice_[0] && mouseX_ <= btnPractice_[0] + btnPractice_[2] &&
                  mouseY_ >= sy && mouseY_ <= sy + 44;
        r_.roundRect(btnPractice_[0], sy, btnPractice_[2], 44, 8,
                     setupPractice_ ? C(0.08f, 0.20f, 0.27f) : ph ? C(0.08f, 0.12f, 0.18f) : PANEL2,
                     setupPractice_ ? CYAN : LINE);
        r_.text((setupPractice_ ? L"☑ " : L"☐ ") + std::wstring(L"AI 陪练  无尽专用 · 不计胜负"),
                btnPractice_[0] + 16, sy, btnPractice_[2] - 32, 44, r_.small(),
                setupPractice_ ? TEXT : MUTED);
    } else if (setupMode_ == "melee") {
        r_.text(L"AI 数量", rightX + 28, sy, 180, 26, r_.small(), CYAN);
        r_.text(std::to_wstring(meleeBots_), rightX + 200, sy - 8, 80, 42, r_.h2(), TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER);
        btnMinus_[0] = rightX + rightW - 190; btnMinus_[1] = sy - 6; btnMinus_[2] = 64; btnMinus_[3] = 42;
        btnPlus_[0] = btnMinus_[0] + 78; btnPlus_[1] = btnMinus_[1]; btnPlus_[2] = 64; btnPlus_[3] = 42;
        r_.roundRect(btnMinus_[0], btnMinus_[1], 64, 42, 8, PANEL2, LINE);
        r_.text(L"−", btnMinus_[0], btnMinus_[1], 64, 42, r_.ui(), TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        r_.roundRect(btnPlus_[0], btnPlus_[1], 64, 42, 8, PANEL2, LINE);
        r_.text(L"+", btnPlus_[0], btnPlus_[1], 64, 42, r_.ui(), TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        r_.text(L"1–8（单人为 1v8）", rightX + 28, sy + 44, 300, 24, r_.tiny(), DIM);

        float fy = sy + 92;
        r_.text(L"阵营", rightX + 28, fy, 180, 26, r_.small(), CYAN);
        r_.text(meleeFactions_ == 0 ? L"不组阵营" : std::to_wstring(meleeFactions_) + L" 阵营",
                rightX + 28, fy + 30, 300, 32, r_.ui(), TEXT);
        btnFaction_[0] = rightX + rightW - 250; btnFaction_[1] = fy + 20; btnFaction_[2] = 210; btnFaction_[3] = 42;
        r_.roundRect(btnFaction_[0], btnFaction_[1], 210, 42, 8, PANEL2, LINE);
        r_.text(L"切换阵营", btnFaction_[0], btnFaction_[1], 210, 42, r_.tiny(), MUTED,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    } else {
        r_.text(L"该模式使用当前选择的语言生成代码；语言只影响代码内容，不影响计分。",
                rightX + 28, sy, rightW - 56, 60, r_.tiny(), DIM);
    }

    if (setupMode_ != "hack" && setupMode_ != "melee") {
        float hy = top + 392;
        r_.text(L"打字提示", rightX + 28, hy, 160, 24, r_.tiny(), CYAN);
        btnHintSmart_[0] = rightX + 28; btnHintSmart_[1] = hy + 28; btnHintSmart_[2] = 190; btnHintSmart_[3] = 44;
        btnHintInstant_[0] = rightX + 230; btnHintInstant_[1] = hy + 28; btnHintInstant_[2] = 190; btnHintInstant_[3] = 44;
        bool sSel = hintMode_ == "smart";
        bool iSel = hintMode_ == "instant";
        r_.roundRect(btnHintSmart_[0], btnHintSmart_[1], 190, 44, 8,
                     sSel ? C(0.08f, 0.20f, 0.27f) : PANEL2, sSel ? CYAN : LINE);
        r_.text(L"智能提示", btnHintSmart_[0], btnHintSmart_[1], 190, 44, r_.small(), sSel ? TEXT : MUTED,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        r_.roundRect(btnHintInstant_[0], btnHintInstant_[1], 190, 44, 8,
                     iSel ? C(0.08f, 0.20f, 0.27f) : PANEL2, iSel ? CYAN : LINE);
        r_.text(L"即时纠错", btnHintInstant_[0], btnHintInstant_[1], 190, 44, r_.small(), iSel ? TEXT : MUTED,
                DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
        r_.text(sSel ? L"卡住 6 秒 / 连续错按 2 次 / 累计错按 3 次时弹出键盘提示。"
                     : L"每次按错立刻弹出目标键与手指提示。",
                rightX + 28, hy + 80, rightW - 56, 44, r_.tiny(), DIM);
    }

    btnMeleeStart_[0] = rightX + 28; btnMeleeStart_[1] = top + panelH - 68;
    btnMeleeStart_[2] = 250; btnMeleeStart_[3] = 50;
    btnMeleeBack_[0] = rightX + 296; btnMeleeBack_[1] = btnMeleeStart_[1];
    btnMeleeBack_[2] = 160; btnMeleeBack_[3] = 50;
    bool sh = mouseX_ >= btnMeleeStart_[0] && mouseX_ <= btnMeleeStart_[0] + 250 &&
              mouseY_ >= btnMeleeStart_[1] && mouseY_ <= btnMeleeStart_[1] + 50;
    r_.roundRect(btnMeleeStart_[0], btnMeleeStart_[1], 250, 50, 10,
                 sh ? C(0.10f, 0.25f, 0.32f) : PANEL2, CYAN);
    r_.text(timedMode || setupMode_ == "melee" ? L"我已了解，进入" : L"进入模块",
            btnMeleeStart_[0], btnMeleeStart_[1], 250, 50, r_.ui(), TEXT,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.roundRect(btnMeleeBack_[0], btnMeleeBack_[1], 160, 50, 10, PANEL, LINE);
    r_.text(L"返回", btnMeleeBack_[0], btnMeleeBack_[1], 160, 50, r_.ui(), MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
}

void App::openHint(const std::wstring& reason, wchar_t wrong) {
    if (race_.text.empty() || race_.rest) return;
    if (nowMs() < hintSuppressUntil_) return;
    size_t index = 0;
    while (index < race_.typed.size() && index < race_.text.size() && race_.typed[index] == race_.text[index]) index++;
    if (index >= race_.text.size()) return;
    hintOpen_ = true;
    hintReason_ = reason;
    hintExpected_ = race_.text[index];
    hintWrong_ = wrong;
}

void App::closeHint() {
    hintOpen_ = false;
    hintSuppressUntil_ = nowMs() + 8000;
}

void App::drawHint() {
    if (!hintOpen_ || race_.text.empty()) return;
    KeyInfo info = aidKeyInfo(hintExpected_);
    float w = r_.width(), h = r_.height();
    float pw = 470, ph = 330;
    float x = w - pw - 40, y = h - ph - 70;
    r_.roundRect(x + 5, y + 6, pw, ph, 14, C(0.0f, 0.0f, 0.0f, 0.45f), C(0, 0, 0, 0));
    r_.roundRect(x, y, pw, ph, 14, C(0.055f, 0.075f, 0.115f, 0.99f), CYAN);
    r_.text(L"键盘提示", x + 20, y + 14, 200, 26, r_.small(), CYAN);
    r_.text(hintReason_, x + 160, y + 16, 220, 22, r_.tiny(), AMBER);
    btnHintClose_[0] = x + pw - 42; btnHintClose_[1] = y + 10; btnHintClose_[2] = 30; btnHintClose_[3] = 30;
    r_.roundRect(btnHintClose_[0], btnHintClose_[1], 30, 30, 6, PANEL2, LINE);
    r_.text(L"×", btnHintClose_[0], btnHintClose_[1], 30, 30, r_.small(), MUTED,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);

    std::wstring display = hintExpected_ == L'\n' ? L"↵" : hintExpected_ == L' ' ? L"␣" : std::wstring(1, hintExpected_);
    r_.roundRect(x + 22, y + 54, 78, 78, 12, C(0.08f, 0.16f, 0.20f), CYAN);
    r_.text(display, x + 22, y + 54, 78, 78, r_.h1(), TEXT,
            DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(info.needShift ? L"需要 Shift" : L"无需 Shift", x + 112, y + 58, 150, 24, r_.tiny(),
            info.needShift ? AMBER : LIME);
    r_.text(info.title, x + 112, y + 86, pw - 140, 30, r_.small(), TEXT);
    r_.text(info.finger, x + 22, y + 140, pw - 44, 44, r_.tiny(), MUTED);

    // Mini keyboard.
    static const wchar_t* rows[] = {
        L"1234567890-=",
        L"qwertyuiop[]\\",
        L"asdfghjkl;'",
        L"zxcvbnm,./",
    };
    float ky = y + 192;
    for (int ri = 0; ri < 4; ri++) {
        std::wstring row = rows[ri];
        float kw = 27, gap = 3;
        float total = row.size() * (kw + gap) - gap;
        float kx = x + (pw - total) / 2;
        for (size_t i = 0; i < row.size(); i++) {
            std::string base = oneAscii(row[i]);
            bool target = base == info.base;
            bool wrong = hintWrong_ && oneAscii(hintWrong_) == base && hintWrong_ != hintExpected_;
            bool shift = info.needShift && ((info.shiftSide == "left" && row[i] == L'q') || false);
            r_.roundRect(kx, ky, kw, 22, 4,
                         target ? C(0.10f, 0.30f, 0.36f) : wrong ? C(0.35f, 0.08f, 0.14f) : C(0.08f, 0.11f, 0.16f),
                         target ? CYAN : wrong ? PINK : LINE);
            r_.text(std::wstring(1, row[i]), kx, ky, kw, 22, r_.tiny(), target ? TEXT : MUTED,
                    DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
            kx += kw + gap;
        }
        ky += 26;
    }
    float ex = x + 100;
    r_.text(L"Shift", ex, ky, 70, 22, r_.tiny(), info.shiftSide == "left" ? AMBER : MUTED);
    r_.text(L"Space", ex + 100, ky, 70, 22, r_.tiny(), info.base == "space" ? CYAN : MUTED);
    r_.text(L"Enter", ex + 200, ky, 70, 22, r_.tiny(), info.base == "enter" ? CYAN : MUTED);
    r_.text(L"Shift", ex + 300, ky, 70, 22, r_.tiny(), info.shiftSide == "right" ? AMBER : MUTED);
}

void App::drawRace() {
    float w = r_.width(), h = r_.height();
    drawHeader(race_.title + L" / RACE",
               race_.mode == "endless" || race_.mode == "practice" ? L"ENDLESS" : L"3 MIN");
    r_.text(L"语言 " + race_.langLabel, 200, 140, 260, 26, r_.tiny(), CYAN);
    float timerX = w - 250;
    r_.text(race_.durationMs ? fmtTime(race_.leftMs) : L"∞", timerX, 66, 200, 44, r_.h2(),
            race_.durationMs && race_.leftMs <= 15000 ? PINK : TEXT, DWRITE_TEXT_ALIGNMENT_TRAILING);
    int matched = matchedPrefix(race_.text, race_.typed);
    int wpm = 0;
    if (race_.startTick) {
        double mins = std::max(0.001, (nowMs() - race_.startTick) / 60000.0);
        wpm = (int)((matched / 5.0) / mins);
    }
    r_.text(L"WPM", timerX, 112, 80, 24, r_.tiny(), DIM, DWRITE_TEXT_ALIGNMENT_TRAILING);
    r_.text(fmtInt(wpm), timerX + 80, 108, 110, 30, r_.ui(), CYAN, DWRITE_TEXT_ALIGNMENT_TRAILING);
    r_.text(L"ROUND " + fmtInt(race_.round), 60, 140, 200, 26, r_.tiny(), DIM);
    r_.text(std::to_wstring(matched) + L" / " + std::to_wstring(race_.text.size()), 60, 166, 300, 26, r_.tiny(), MUTED);

    // Player progress.
    float barW = race_.mode == "timed" ? w - 120 : w - 520;
    r_.roundRect(60, 176, barW, 12, 6, C(0.08f, 0.12f, 0.18f), LINE);
    if (!race_.text.empty()) {
        float pct = (float)matched / (float)race_.text.size();
        r_.roundRect(60, 176, barW * pct, 12, 6, CYAN, CYAN);
    }

    if (inRoom_ && !race_.players.empty()) {
        float ax = w - 440, ay = 112, ah = 16 + std::min<int>(5, race_.players.size()) * 22;
        r_.roundRect(ax, ay, 380, ah, 10, PANEL, LINE);
        r_.text(L"联机玩家", ax + 16, ay + 6, 150, 22, r_.tiny(), CYAN);
        for (int i = 0; i < (int)race_.players.size() && i < 5; i++) {
            auto& p = race_.players[i];
            float py = ay + 28 + i * 22;
            float pct = race_.text.empty() ? 0 : (float)p.matched / (float)race_.text.size();
            r_.text(p.name.empty() ? L"玩家" : p.name, ax + 16, py, 100, 20, r_.tiny(), TEXT);
            r_.roundRect(ax + 120, py + 5, 180, 8, 4, C(0.08f, 0.12f, 0.18f), LINE);
            r_.roundRect(ax + 120, py + 5, 180 * pct, 8, 4, p.done ? LIME : CYAN, p.done ? LIME : CYAN);
            r_.text(fmtInt(p.wpm), ax + 310, py, 50, 20, r_.tiny(), MUTED, DWRITE_TEXT_ALIGNMENT_TRAILING);
        }
    } else if (race_.mode == "racebot" || race_.mode == "practice") {
        float ax = w - 430, ay = 112;
        r_.roundRect(ax, ay, 370, 60, 10, PANEL, LINE);
        r_.text(L"大肥鱼", ax + 18, ay + 8, 120, 24, r_.small(), TEXT);
        r_.text(L"AI", ax + 90, ay + 9, 40, 22, r_.tiny(), PINK);
        r_.text(fmtInt(race_.aiWpm) + L" WPM", ax + 250, ay + 9, 100, 22, r_.tiny(), MUTED,
                DWRITE_TEXT_ALIGNMENT_TRAILING);
        float ap = race_.text.empty() ? 0 : (float)race_.aiMatched / (float)race_.text.size();
        r_.roundRect(ax + 18, ay + 40, 334, 8, 4, C(0.08f, 0.12f, 0.18f), LINE);
        r_.roundRect(ax + 18, ay + 40, 334 * ap, 8, 4, race_.aiDone ? LIME : PURPLE, race_.aiDone ? LIME : PURPLE);
    }

    drawRaceCode(60, 214, w - 120, h - 292);
    r_.text(L"ESC 返回菜单 · Enter 换行 · Backspace 修正 · 当前字符会高亮",
            60, h - 54, w - 540, 26, r_.tiny(), DIM);
    if (race_.typed.size() < race_.text.size()) {
        wchar_t expected = race_.text[race_.typed.size()];
        std::wstring key;
        if (expected == L'\n') key = L"Enter";
        else if (expected == L' ') key = L"Space";
        else {
            bool shift = (expected >= L'A' && expected <= L'Z') ||
                         std::wstring(L"~!@#$%^&*()_+{}|:\"<>?").find(expected) != std::wstring::npos;
            key = (shift ? L"Shift + " : L"") + std::wstring(1, (wchar_t)towlower(expected));
        }
        r_.text(L"下一键  " + key, w - 380, h - 54, 320, 26, r_.tiny(), CYAN,
                DWRITE_TEXT_ALIGNMENT_TRAILING);
    }
    drawHint();

    if (race_.rest) {
        r_.fillRect(0, 0, w, h, C(0.01f, 0.02f, 0.04f, 0.80f));
        float left = (race_.restMs - (float)(nowMs() - race_.restStart)) / 1000.0f;
        int n = std::max(0, (int)ceilf(left));
        r_.text(L"本轮结束", 0, h * 0.32f, w, 60, r_.h1(), TEXT, DWRITE_TEXT_ALIGNMENT_CENTER);
        r_.text(L"5 秒后进入下一轮", 0, h * 0.42f, w, 30, r_.small(), MUTED, DWRITE_TEXT_ALIGNMENT_CENTER);
        r_.text(fmtInt(n), 0, h * 0.46f, w, 130, r_.h1(), CYAN, DWRITE_TEXT_ALIGNMENT_CENTER);
        r_.text(L"按 ESC 退出无尽模式", 0, h * 0.64f, w, 26, r_.tiny(), DIM, DWRITE_TEXT_ALIGNMENT_CENTER);
    }
}

void App::drawRaceCode(float x, float y, float w, float h) {
    r_.roundRect(x, y, w, h, 14, PANEL, LINE);
    r_.fillRect(x, y, w, 44, C(0.07f, 0.10f, 0.16f));
    r_.text(L"HACKNET / 代码输入", x + 18, y + 10, 300, 26, r_.tiny(), LIME);
    r_.text(L"↵ = Enter 换行", x + w - 230, y + 10, 200, 26, r_.tiny(), AMBER,
            DWRITE_TEXT_ALIGNMENT_TRAILING);
    r_.line(x, y + 50, x + w, y + 50, LINE, 1);

    int matched = matchedPrefix(race_.text, race_.typed);
    int firstError = -1;
    for (size_t i = 0; i < race_.typed.size() && i < race_.text.size(); i++) {
        if (race_.typed[i] != race_.text[i]) { firstError = (int)i; break; }
    }
    std::wstring one = L"MMMMMMMMMM";
    float charW = std::max(8.0f, r_.measure(one, r_.mono()) / 10.0f);
    float lineH = 31.0f;
    float cx = x + 26, cy = y + 70;
    size_t start = 0, line = 0;
    int caretLine = -1, caretCol = 0;
    {
        size_t idx = race_.typed.size();
        size_t s = 0;
        int ln = 0;
        while (true) {
            size_t e = race_.text.find(L'\n', s);
            size_t end = e == std::wstring::npos ? race_.text.size() : e;
            if (idx >= s && idx <= end) { caretLine = ln; caretCol = (int)(idx - s); break; }
            if (e == std::wstring::npos) break;
            s = e + 1;
            ln++;
        }
    }
    while (start <= race_.text.size()) {
        size_t e = race_.text.find(L'\n', start);
        size_t end = e == std::wstring::npos ? race_.text.size() : e;
        if (cy + lineH > y + h - 20) break;
        float lx = cx;
        float ly = cy + line * lineH;
        std::wstring full = race_.text.substr(start, end - start);
        r_.text(full, lx, ly, w - 70, lineH, r_.mono(), C(0.55f, 0.65f, 0.80f));
        int m = std::max(0, std::min((int)(end - start), matched - (int)start));
        if (m > 0) {
            std::wstring done = race_.text.substr(start, m);
            r_.text(done, lx, ly, w - 70, lineH, r_.mono(), C(0.39f, 0.95f, 1.0f));
        }
        if (firstError >= (int)start && firstError < (int)end) {
            std::wstring bad(1, race_.text[firstError]);
            float bx = lx + (firstError - (int)start) * charW;
            r_.text(bad, bx, ly, 40, lineH, r_.mono(), PINK);
        }
        if (caretLine == (int)line) {
            float px = lx + caretCol * charW;
            r_.fillRect(px, ly + 3, 2.5f, lineH - 6, CYAN);
        }
        if (e != std::wstring::npos) {
            float ax = lx + full.size() * charW;
            r_.text(L"↵", ax, ly, 30, lineH, r_.small(), AMBER);
            start = e + 1;
            line++;
        } else {
            break;
        }
    }
    if (race_.typed.size() > race_.text.size()) return;
}

void App::drawHack() {
    float w = r_.width(), h = r_.height();
    std::wstring title = (lastMode_ == "melee" ? L"Hacknet 混战" : L"Hacknet 攻防");
    title += L" / AI x" + std::to_wstring(std::max(1, hack_.botCount));
    drawHeader(title, lastMode_ == "melee" ? L"MELEE" : L"HACKNET");
    r_.text(fmtTime(hack_.leftMs), w - 230, 66, 180, 44, r_.h2(),
            hack_.leftMs <= 15000 ? PINK : TEXT, DWRITE_TEXT_ALIGNMENT_TRAILING);
    r_.text(fmtInt(hack_.score), 60, 74, 150, 40, r_.h2(), CYAN);
    r_.text(L"SCORE", 60, 112, 100, 22, r_.tiny(), DIM);
    r_.text(L"BOT " + fmtInt(hack_.botScore), 160, 112, 140, 22, r_.tiny(), PINK);
    if (hack_.factions) {
        r_.text(L"阵营 " + std::to_wstring(hack_.factions) + L" · AI 同阵营", 300, 112, 240, 22, r_.tiny(), AMBER);
    }

    if (hack_.lockMs > 0) {
        r_.roundRect(40, 132, w - 80, 34, 7, C(0.16f, 0.04f, 0.08f), PINK);
        r_.text(L"IP TRACKING ALERT · " + (hack_.alarm.empty() ? L"最近攻击 AI" : hack_.alarm) +
                L" · 恢复锁定 " + fmtSec(hack_.lockMs / 1000.0),
                54, 132, w - 120, 34, r_.tiny(), C(1.0f, 0.82f, 0.88f));
    }

    float lx = 40, ly = 176, lw = w * 0.66f, lh = h - 226;
    r_.roundRect(lx, ly, lw, lh, 14, PANEL, LINE);
    r_.fillRect(lx, ly, lw, 42, C(0.07f, 0.10f, 0.16f));
    r_.text(L"HACKNET REMOTE SHELL", lx + 18, ly + 10, 300, 24, r_.tiny(), LIME);
    r_.text(L"输入 help 查看指令", lx + lw - 230, ly + 10, 210, 24, r_.tiny(), DIM, DWRITE_TEXT_ALIGNMENT_TRAILING);
    drawHackLog(lx + 14, ly + 52, lw - 28, lh - 108);

    r_.fillRect(lx, ly + lh - 56, lw, 56, C(0.06f, 0.09f, 0.14f));
    r_.text(L"$", lx + 18, ly + lh - 42, 24, 28, r_.mono(), CYAN);
    r_.text(W(hack_.input), lx + 42, ly + lh - 43, lw - 90, 30, r_.mono(), TEXT);
    r_.text(L"Enter 执行 · ESC 返回", lx + lw - 220, ly + lh - 41, 200, 24, r_.tiny(), DIM,
            DWRITE_TEXT_ALIGNMENT_TRAILING);

    float rx = lx + lw + 16, ry = 176, rw = w - rx - 40, rh = h - 226;
    r_.roundRect(rx, ry, rw, rh, 14, PANEL, LINE);
    r_.text(L"TARGET", rx + 18, ry + 14, 200, 24, r_.tiny(), PINK);
    r_.text(W(hack_.target), rx + 18, ry + 40, rw - 36, 28, r_.small(), TEXT);
    r_.text(hack_.probed ? L"PROBED" : L"NOT PROBED", rx + 18, ry + 76, 180, 22, r_.tiny(),
            hack_.probed ? LIME : DIM);
    r_.text(hack_.access ? L"ACCESS GRANTED" : L"NO ACCESS", rx + 18, ry + 100, 200, 22, r_.tiny(),
            hack_.access ? LIME : PINK);
    r_.text(hack_.fwSolved ? L"FIREWALL DOWN" : L"FIREWALL ACTIVE", rx + 18, ry + 124, 200, 22, r_.tiny(),
            hack_.fwSolved ? LIME : AMBER);
    r_.text(L"analyze " + std::to_wstring(hack_.fwAnalyze) + L"/6", rx + 160, ry + 124, 120, 22, r_.tiny(), DIM);
    r_.text(hack_.decrypted ? L"DEC 已解密" : L"DEC 已加密", rx + 18, ry + 148, 200, 22, r_.tiny(),
            hack_.decrypted ? LIME : PINK);

    float py = ry + 180;
    r_.text(L"PORTS", rx + 18, py, 100, 22, r_.tiny(), CYAN);
    py += 24;
    if (hack_.ports.empty()) {
        r_.text(L"probe 后显示端口", rx + 18, py, rw - 36, 24, r_.tiny(), DIM);
        py += 24;
    } else {
        for (auto& p : hack_.ports) {
            auto pp = split(p, '/');
            std::wstring label = pp.size() >= 2 ? W(pp[0] + "/" + pp[1]) : W(p);
            bool cracked = false;
            if (pp.size() >= 1) {
                for (auto& c : hack_.cracked) if (c == pp[0]) cracked = true;
            }
            r_.text(label, rx + 18, py, 120, 22, r_.monoSmall(), cracked ? LIME : MUTED);
            r_.text(pp.size() >= 3 ? W(pp[2]) : L"", rx + 140, py, rw - 160, 22, r_.tiny(), DIM);
            py += 24;
        }
    }
    py += 8;
    r_.text(L"FILES", rx + 18, py, 100, 22, r_.tiny(), CYAN);
    py += 24;
    if (hack_.files.empty()) {
        r_.text(L"porthack 后显示文件", rx + 18, py, rw - 36, 24, r_.tiny(), DIM);
        py += 24;
    }
    for (auto& f : hack_.files) {
        if (py > ry + rh - 72) break;
        D2D1_COLOR_F color = f.deleted ? PINK : f.downloaded ? LIME : MUTED;
        r_.text(W(f.path), rx + 18, py, rw - 70, 22, r_.monoSmall(), color);
        r_.text(fmtInt(f.points), rx + rw - 58, py, 40, 22, r_.tiny(), DIM, DWRITE_TEXT_ALIGNMENT_TRAILING);
        py += 24;
    }
    r_.text(L"再次破解：" + fmtInt(hack_.recrack) + L" 次", rx + 18, ry + rh - 64, rw - 36, 22, r_.tiny(), DIM);
    int ownLost = 0;
    for (auto& f : hack_.ownFiles) if (f.deleted) ownLost++;
    r_.text(L"YOUR NODE  " + std::to_wstring(ownLost) + L"/" + std::to_wstring(hack_.ownFiles.size()) +
            L" 被删除", rx + 18, ry + rh - 40, rw - 36, 22, r_.tiny(), ownLost ? PINK : LIME);
}

void App::drawHackLog(float x, float y, float w, float h) {
    std::vector<std::wstring> lines;
    std::wstring cur;
    for (wchar_t ch : hack_.log) {
        if (ch == L'\n') { lines.push_back(cur); cur.clear(); }
        else cur.push_back(ch);
    }
    if (!cur.empty()) lines.push_back(cur);
    int maxLines = std::max(3, (int)(h / 22));
    int start = std::max(0, (int)lines.size() - maxLines);
    float yy = y;
    for (int i = start; i < (int)lines.size(); i++) {
        D2D1_COLOR_F color = MUTED;
        const auto& s = lines[i];
        if (!s.empty() && s[0] == L'>') color = CYAN;
        else if (s.find(L"成功") != std::wstring::npos || s.find(L"+") != std::wstring::npos) color = LIME;
        else if (s.find(L"失败") != std::wstring::npos || s.find(L"错误") != std::wstring::npos) color = PINK;
        r_.text(s, x, yy, w, 22, r_.monoSmall(), color);
        yy += 22;
    }
    if (lines.empty()) r_.text(L"等待指令…", x, y, w, 24, r_.monoSmall(), DIM);
}

void App::drawResults() {
    float w = r_.width(), h = r_.height();
    drawHeader(result_.title + L" / RESULT", L"ROUND OVER");
    r_.text(L"ROUND OVER", 0, 150, w, 26, r_.tiny(), AMBER, DWRITE_TEXT_ALIGNMENT_CENTER);
    if (result_.mode == "practice") {
        r_.text(L"练习完成", 0, 182, w, 64, r_.h1(), TEXT, DWRITE_TEXT_ALIGNMENT_CENTER);
    } else {
        r_.text(result_.winner.empty() ? L"本局结束" : result_.winner + L" 获胜", 0, 182, w, 64, r_.h1(), TEXT,
                DWRITE_TEXT_ALIGNMENT_CENTER);
    }
    if (result_.hack) {
        r_.text(L"你的分数 " + fmtInt(result_.score) + L" · 大肥鱼 " + fmtInt(result_.botScore),
                0, 266, w, 30, r_.small(), MUTED, DWRITE_TEXT_ALIGNMENT_CENTER);
    } else {
        r_.text(L"WPM " + fmtInt(result_.wpm) + L" · 准确率 " + fmtInt(result_.acc) + L"% · 用时 " +
                fmtSec(result_.seconds),
                0, 266, w, 30, r_.small(), MUTED, DWRITE_TEXT_ALIGNMENT_CENTER);
    }
    if (!result_.reason.empty()) {
        r_.text(L"结束原因：" + result_.reason, 0, 306, w, 26, r_.tiny(), DIM,
                DWRITE_TEXT_ALIGNMENT_CENTER);
    }

    float bw = 220, bh = 54, gap = 16;
    float x = w / 2 - bw - gap / 2, y = 390;
    btnRestart_[0] = x; btnRestart_[1] = y; btnRestart_[2] = bw; btnRestart_[3] = bh;
    btnMenu_[0] = x + bw + gap; btnMenu_[1] = y; btnMenu_[2] = bw; btnMenu_[3] = bh;
    bool hov1 = mouseX_ >= x && mouseX_ <= x + bw && mouseY_ >= y && mouseY_ <= y + bh;
    bool hov2 = mouseX_ >= x + bw + gap && mouseX_ <= x + 2 * bw + gap && mouseY_ >= y && mouseY_ <= y + bh;
    r_.roundRect(x, y, bw, bh, 10, hov1 ? C(0.10f, 0.23f, 0.30f) : PANEL2, CYAN);
    r_.text(L"再来一局", x, y, bw, bh, r_.ui(), TEXT, DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.roundRect(x + bw + gap, y, bw, bh, 10, hov2 ? C(0.10f, 0.13f, 0.20f) : PANEL, LINE);
    r_.text(L"返回菜单", x + bw + gap, y, bw, bh, r_.ui(), MUTED, DWRITE_TEXT_ALIGNMENT_CENTER, DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    r_.text(L"ESC 返回菜单", 0, y + bh + 26, w, 24, r_.tiny(), DIM, DWRITE_TEXT_ALIGNMENT_CENTER);
}

} // namespace cr



