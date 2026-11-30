#pragma once
#include <windows.h>
#include <string>
#include <vector>
#include <cstdint>
#include "render.h"
#include "net.h"
#include "music.h"

namespace cr {

enum class Screen { Lang, Theme, Menu, Race, Hack, Results, RaceMenu, Options, Melee, Setup, LobbyConnect, Lobby, Room };

struct RoomInfo {
    int id = 0;
    std::wstring name;
    std::string mode;
    std::string lang;
    std::string status;
    int players = 0;
    int maxPlayers = 8;
    std::wstring host;
};

struct RoomPlayer {
    int id = 0;
    std::wstring name;
    bool host = false;
    std::string faction;
};

struct Card {
    float x, y, w, h;
    std::string mode;
    std::wstring title;
    std::wstring sub;
    D2D1_COLOR_F accent;
};

struct RacePlayer {
    int id = 0;
    std::wstring name;
    int matched = 0;
    int wpm = 0;
    bool done = false;
};

struct RaceView {
    std::string mode;
    std::wstring title;
    std::wstring langLabel;
    std::wstring text;
    std::wstring typed;
    std::vector<RacePlayer> players;
    int keys = 0;
    int errors = 0;
    int durationMs = 0;
    int leftMs = -1;
    int aiMatched = 0;
    int aiWpm = 0;
    bool aiDone = false;
    int round = 1;
    bool rest = false;
    uint64_t restStart = 0;
    int restMs = 5000;
    uint64_t startTick = 0;
    bool dirty = false;
    uint64_t lastSend = 0;
};

struct HackFile {
    std::string path;
    int points = 0;
    bool downloaded = false;
    bool deleted = false;
};

struct HackView {
    int score = 0;
    int botScore = 0;
    int botCount = 1;
    int factions = 0;
    std::string target;
    bool probed = false;
    bool access = false;
    std::vector<std::string> ports;
    std::vector<std::string> cracked;
    std::vector<HackFile> files;
    std::vector<HackFile> ownFiles;
    std::vector<int> botScores;
    std::wstring alarm;
    int lockMs = 0;
    bool fwSolved = false;
    int fwAnalyze = 0;
    bool decrypted = false;
    std::wstring log;
    std::string input;
    int leftMs = 180000;
    int recrack = 0;
};

struct ResultView {
    bool hack = false;
    std::wstring title;
    std::wstring winner;
    std::wstring reason;
    int score = 0;
    int botScore = 0;
    int wpm = 0;
    int acc = 100;
    double seconds = 0;
    std::wstring text;
    std::string mode;
};

class App {
public:
    App();
    ~App();

    bool init(HWND hwnd);
    void shutdown();
    void frame();
    void resize();
    void onChar(wchar_t ch);
    void onKey(WPARAM key);
    void onMouseMove(float x, float y);
    void onMouseDown(float x, float y);
    bool running() const { return running_; }

private:
    void startServerIfNeeded();
    void connectToHost();
    void stopServer();
    void pollNet();
    void handleLine(const std::string& line);

    void sendStart(const std::string& mode);
    void sendTyped();
    void sendHack();

    void drawMenu();
    void drawLang();
    void drawTheme();
    void drawCursor();
    D2D1_COLOR_F themeBg() const;
    D2D1_COLOR_F themeAccent() const;
    void drawRaceMenu();
    void drawOptions();
    void drawMelee();
    void drawSetup();
    void drawLobbyConnect();
    void drawLobby();
    void drawRoom();
    void drawRace();
    void drawHack();
    void drawResults();
    void drawHeader(const std::wstring& section, const std::wstring& badge);
    void drawMusic();
    void drawRaceCode(float x, float y, float w, float h);
    void drawHackLog(float x, float y, float w, float h);

    void menuClick(float x, float y);
    void langClick(float x, float y);
    void themeClick(float x, float y);
    void raceMenuClick(float x, float y);
    void optionsClick(float x, float y);
    void meleeClick(float x, float y);
    void setupClick(float x, float y);
    void lobbyConnectClick(float x, float y);
    void lobbyClick(float x, float y);
    void roomClick(float x, float y);
    void resultsClick(float x, float y);
    void resetRace();
    void resetHack();
    void openSetup(const std::string& mode, bool practice);
    void startSetup();
    void openHint(const std::wstring& reason, wchar_t wrong = 0);
    void closeHint();
    void drawHint();

    void connectLobby(const std::string& host);
    void startLobbyServerIfNeeded(const std::string& host);
    void pollLobby();
    void handleLobbyLine(const std::string& line);
    void leaveLobbyRoom();

    HWND hwnd_ = nullptr;
    Renderer r_;
    NetClient net_;
    NetClient lobbyNet_;
    Screen screen_ = Screen::Menu;
    int uiLang_ = 0;
    int theme_ = 0;
    int cursor_ = 0;
    float bgRects_[5][4] = {};
    float diffRects_[3][4] = {};
    float btnTheme_[4] = {0, 0, 0, 0};
    float uiLangRects_[6][4] = {};
    float btnLang_[4] = {0, 0, 0, 0};
    bool running_ = true;
    bool serverStarted_ = false;
    PROCESS_INFORMATION serverPi_{};
    bool lobbyServerStarted_ = false;
    PROCESS_INFORMATION lobbyPi_{};
    std::string status_ = "正在连接主机…";
    float mouseX_ = 0, mouseY_ = 0;

    bool inLobby_ = false;
    bool inRoom_ = false;
    int myId_ = 0;
    int roomId_ = 0;
    int roomHostId_ = 0;
    std::string roomStatus_ = "idle";
    std::string lobbyIp_ = "127.0.0.1";
    std::string lobbyName_ = "PLAYER";
    int lobbyField_ = 0;
    int lobbyMode_ = 0;
    int lobbyLang_ = 0;
    int lobbyAi_ = 3;
    int lobbyFactions_ = 0;
    int roomAi_ = 3;
    int roomFactions_ = 0;
    bool lobbyPractice_ = false;
    int lobbyDropdown_ = -1;
    std::vector<RoomInfo> rooms_;
    std::vector<RoomPlayer> roomPlayers_;
    int roomListCount_ = 0;
    int votes_ = 0;
    std::wstring roomName_;
    std::string roomMode_ = "endless";
    std::string roomLang_ = "mixed";
    bool roomPractice_ = false;
    std::wstring lobbyError_;

    float btnLobby_[4] = {0, 0, 0, 0};
    float btnLobbyConnect_[4] = {0, 0, 0, 0};
    float btnLobbyBack_[4] = {0, 0, 0, 0};
    float lobbyFieldIp_[4] = {0, 0, 0, 0};
    float lobbyFieldName_[4] = {0, 0, 0, 0};
    float btnLobbyMode_[4] = {0, 0, 0, 0};
    float btnLobbyLang_[4] = {0, 0, 0, 0};
    float btnLobbyPractice_[4] = {0, 0, 0, 0};
    float btnLobbyAi_[4] = {0, 0, 0, 0};
    float btnLobbyFaction_[4] = {0, 0, 0, 0};
    float btnLobbyCreate_[4] = {0, 0, 0, 0};
    float btnRoomStart_[4] = {0, 0, 0, 0};
    float btnRoomLeave_[4] = {0, 0, 0, 0};
    float btnRoomRestart_[4] = {0, 0, 0, 0};
    float btnRoomFaction_[4] = {0, 0, 0, 0};
    float roomRows_[8][4] = {};
    float lobbyDropRects_[10][4] = {};

    std::vector<Card> cards_;
    RaceView race_;
    HackView hack_;
    ResultView result_;
    MusicPlayer music_;
    std::string lastMode_ = "endless";
    std::string lastLang_ = "mixed";
    std::string lastDiff_ = "medium";
    bool lastPractice_ = false;
    std::string setupMode_ = "endless";
    std::string setupLang_ = "mixed";
    std::string setupDiff_ = "medium";
    bool setupPractice_ = false;
    std::string pendingMode_ = "endless";
    bool pendingPractice_ = false;
    int meleeBots_ = 3;
    int meleeFactions_ = 0;
    std::string hintMode_ = "smart";
    bool hintOpen_ = false;
    std::wstring hintReason_;
    wchar_t hintExpected_ = 0;
    wchar_t hintWrong_ = 0;
    uint64_t hintSuppressUntil_ = 0;
    uint64_t hintLastInput_ = 0;
    int hintWrongStreak_ = 0;
    int hintWrongTotal_ = 0;

    // Result / setup buttons
    float btnRestart_[4] = {0, 0, 0, 0};
    float btnMenu_[4] = {0, 0, 0, 0};
    float musicButton_[4] = {0, 0, 0, 0};
    float btnMinus_[4] = {0, 0, 0, 0};
    float btnPlus_[4] = {0, 0, 0, 0};
    float btnFaction_[4] = {0, 0, 0, 0};
    float btnMeleeStart_[4] = {0, 0, 0, 0};
    float btnMeleeBack_[4] = {0, 0, 0, 0};
    float btnPractice_[4] = {0, 0, 0, 0};
    float btnHintSmart_[4] = {0, 0, 0, 0};
    float btnHintInstant_[4] = {0, 0, 0, 0};
    float btnHintClose_[4] = {0, 0, 0, 0};
    float langRects_[10][4] = {};
};

} // namespace cr

