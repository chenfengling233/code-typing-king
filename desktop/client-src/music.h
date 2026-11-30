#pragma once
#include <windows.h>
#include <string>

namespace cr {

class MusicPlayer {
public:
    ~MusicPlayer() { close(); }
    bool openDialog(HWND owner);
    void toggle();
    void close();
    bool active() const { return opened_; }
    bool playing() const;
    std::wstring label() const;
    std::wstring lastError() const { return error_; }

private:
    bool opened_ = false;
    std::wstring path_;
    std::wstring name_;
    std::wstring error_;
};

} // namespace cr
