#pragma once
#include <windows.h>

namespace cr {
inline UINT DpiForWindowSafe(HWND hwnd) {
    typedef UINT(WINAPI* GetDpiFn)(HWND);
    static GetDpiFn fn = (GetDpiFn)GetProcAddress(GetModuleHandleW(L"user32.dll"), "GetDpiForWindow");
    UINT dpi = fn ? fn(hwnd) : 0;
    return dpi ? dpi : 96;
}
} // namespace cr
