#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <winsock2.h>
#include <windows.h>
#include <windowsx.h>
#include <algorithm>
#include "app.h"
#include "dpi.h"

using namespace cr;

static App* g_app = nullptr;

static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
        case WM_SIZE:
            if (g_app) g_app->resize();
            return 0;
        case WM_CHAR:
            if (g_app) g_app->onChar((wchar_t)wParam);
            return 0;
        case WM_KEYDOWN:
            if (g_app) g_app->onKey(wParam);
            return 0;
        case WM_MOUSEMOVE: {
            if (g_app) {
                UINT dpi = DpiForWindowSafe(hwnd);
                if (!dpi) dpi = 96;
                float x = (float)GET_X_LPARAM(lParam) * 96.0f / dpi;
                float y = (float)GET_Y_LPARAM(lParam) * 96.0f / dpi;
                g_app->onMouseMove(x, y);
            }
            return 0;
        }
        case WM_LBUTTONDOWN: {
            if (g_app) {
                UINT dpi = DpiForWindowSafe(hwnd);
                if (!dpi) dpi = 96;
                float x = (float)GET_X_LPARAM(lParam) * 96.0f / dpi;
                float y = (float)GET_Y_LPARAM(lParam) * 96.0f / dpi;
                g_app->onMouseDown(x, y);
            }
            return 0;
        }
        case WM_ERASEBKGND:
            return 1;
        case WM_PAINT: {
            PAINTSTRUCT ps;
            BeginPaint(hwnd, &ps);
            EndPaint(hwnd, &ps);
            return 0;
        }
        case WM_GETMINMAXINFO: {
            MINMAXINFO* mm = (MINMAXINFO*)lParam;
            mm->ptMinTrackSize.x = 1000;
            mm->ptMinTrackSize.y = 640;
            return 0;
        }
        case WM_CLOSE:
            DestroyWindow(hwnd);
            return 0;
        case WM_DESTROY:
            PostQuitMessage(0);
            return 0;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR, int) {
    SetProcessDPIAware();
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.style = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInst;
    wc.hIcon = LoadIconW(hInst, MAKEINTRESOURCEW(1));
    wc.hIconSm = LoadIconW(hInst, MAKEINTRESOURCEW(1));
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.hbrBackground = (HBRUSH)GetStockObject(BLACK_BRUSH);
    wc.lpszClassName = L"CodeTypingKingWindow";
    if (!RegisterClassExW(&wc)) return 1;

    RECT wr{0, 0, 1440, 900};
    AdjustWindowRect(&wr, WS_OVERLAPPEDWINDOW, FALSE);
    HWND hwnd = CreateWindowExW(
        0, wc.lpszClassName, L"代码打字王 DX · PY + C++ / Direct2D",
        WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT, CW_USEDEFAULT,
        wr.right - wr.left, wr.bottom - wr.top,
        nullptr, nullptr, hInst, nullptr);
    if (!hwnd) return 2;
    ShowWindow(hwnd, SW_SHOW);
    UpdateWindow(hwnd);

    App app;
    g_app = &app;
    if (!app.init(hwnd)) {
        MessageBoxW(hwnd, L"Direct2D 初始化失败，请确认 Windows 已安装 DirectX/Direct2D 运行库。",
                    L"代码打字王 DX", MB_OK | MB_ICONERROR);
        return 3;
    }

    MSG msg{};
    while (app.running()) {
        while (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE)) {
            if (msg.message == WM_QUIT) {
                app.shutdown();
                g_app = nullptr;
                return 0;
            }
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        app.frame();
        Sleep(16);
    }

    app.shutdown();
    g_app = nullptr;
    return 0;
}

