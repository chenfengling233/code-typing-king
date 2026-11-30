#include "music.h"
#include <commdlg.h>
#include <mmsystem.h>
#include <algorithm>
#include <cwctype>

namespace cr {

static const wchar_t* ALIAS = L"cr_music_dx";

static std::wstring baseName(const std::wstring& path) {
    size_t p = path.find_last_of(L"\\/");
    return p == std::wstring::npos ? path : path.substr(p + 1);
}

static std::wstring mciError(MCIERROR code) {
    wchar_t buf[256] = L"";
    if (code && mciGetErrorStringW(code, buf, 256)) return buf;
    return L"MCI 错误";
}

bool MusicPlayer::openDialog(HWND owner) {
    wchar_t file[MAX_PATH] = L"";
    OPENFILENAMEW ofn{};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = owner;
    ofn.lpstrFilter = L"音频文件 (*.mp3;*.wav)\0*.mp3;*.wav\0所有文件 (*.*)\0*.*\0";
    ofn.lpstrFile = file;
    ofn.nMaxFile = MAX_PATH;
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST;
    ofn.lpstrTitle = L"选择本地音乐";
    if (!GetOpenFileNameW(&ofn)) return false;

    close();
    path_ = file;
    name_ = baseName(path_);
    std::wstring ext;
    size_t dot = name_.find_last_of(L'.');
    if (dot != std::wstring::npos) ext = name_.substr(dot);
    std::transform(ext.begin(), ext.end(), ext.begin(), towlower);
    std::wstring type = (ext == L".wav") ? L"waveaudio" : L"mpegvideo";
    std::wstring cmd = L"open \"" + path_ + L"\" type " + type + L" alias " + ALIAS;
    MCIERROR err = mciSendStringW(cmd.c_str(), nullptr, 0, nullptr);
    if (err) {
        error_ = mciError(err);
        opened_ = false;
        return false;
    }
    cmd = L"play " + std::wstring(ALIAS);
    err = mciSendStringW(cmd.c_str(), nullptr, 0, nullptr);
    if (err) {
        error_ = mciError(err);
        mciSendStringW((L"close " + std::wstring(ALIAS)).c_str(), nullptr, 0, nullptr);
        opened_ = false;
        return false;
    }
    opened_ = true;
    error_.clear();
    return true;
}

bool MusicPlayer::playing() const {
    if (!opened_) return false;
    wchar_t mode[64] = L"";
    mciSendStringW((L"status " + std::wstring(ALIAS) + L" mode").c_str(), mode, 64, nullptr);
    return std::wstring(mode) == L"playing";
}

void MusicPlayer::toggle() {
    if (!opened_) return;
    wchar_t mode[64] = L"";
    mciSendStringW((L"status " + std::wstring(ALIAS) + L" mode").c_str(), mode, 64, nullptr);
    std::wstring m(mode);
    if (m == L"playing") {
        mciSendStringW((L"pause " + std::wstring(ALIAS)).c_str(), nullptr, 0, nullptr);
    } else if (m == L"paused") {
        mciSendStringW((L"resume " + std::wstring(ALIAS)).c_str(), nullptr, 0, nullptr);
    } else {
        mciSendStringW((L"play " + std::wstring(ALIAS)).c_str(), nullptr, 0, nullptr);
    }
}

void MusicPlayer::close() {
    if (opened_) {
        mciSendStringW((L"close " + std::wstring(ALIAS)).c_str(), nullptr, 0, nullptr);
    }
    opened_ = false;
    path_.clear();
    name_.clear();
}

std::wstring MusicPlayer::label() const {
    if (!opened_) return L"♪ 本地音乐";
    return (playing() ? L"♪ " : L"❚❚ ") + name_;
}

} // namespace cr
