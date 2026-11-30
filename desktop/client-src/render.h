#pragma once
#include <windows.h>
#include <d2d1.h>
#include <dwrite.h>
#include <string>

namespace cr {

inline D2D1_COLOR_F C(float r, float g, float b, float a = 1.0f) {
    return D2D1::ColorF(r, g, b, a);
}

class Renderer {
public:
    bool init(HWND hwnd);
    void shutdown();
    void resize(UINT pxWidth, UINT pxHeight, UINT dpi);
    void begin();
    void end();
    void clear(D2D1_COLOR_F color);
    void fillRect(float x, float y, float w, float h, D2D1_COLOR_F color);
    void roundRect(float x, float y, float w, float h, float radius, D2D1_COLOR_F fill, D2D1_COLOR_F border);
    void line(float x1, float y1, float x2, float y2, D2D1_COLOR_F color, float width = 1.0f);
    void text(const std::wstring& s, float x, float y, float w, float h,
              IDWriteTextFormat* fmt, D2D1_COLOR_F color,
              DWRITE_TEXT_ALIGNMENT align = DWRITE_TEXT_ALIGNMENT_LEADING,
              DWRITE_PARAGRAPH_ALIGNMENT valign = DWRITE_PARAGRAPH_ALIGNMENT_NEAR);
    float measure(const std::wstring& s, IDWriteTextFormat* fmt);

    float width() const { return width_; }
    float height() const { return height_; }

    IDWriteTextFormat* ui() { return ui_; }
    IDWriteTextFormat* small() { return small_; }
    IDWriteTextFormat* tiny() { return tiny_; }
    IDWriteTextFormat* h1() { return h1_; }
    IDWriteTextFormat* h2() { return h2_; }
    IDWriteTextFormat* mono() { return mono_; }
    IDWriteTextFormat* monoSmall() { return monoSmall_; }

private:
    ID2D1Factory* factory_ = nullptr;
    ID2D1HwndRenderTarget* target_ = nullptr;
    IDWriteFactory* write_ = nullptr;
    IDWriteTextFormat* ui_ = nullptr;
    IDWriteTextFormat* small_ = nullptr;
    IDWriteTextFormat* tiny_ = nullptr;
    IDWriteTextFormat* h1_ = nullptr;
    IDWriteTextFormat* h2_ = nullptr;
    IDWriteTextFormat* mono_ = nullptr;
    IDWriteTextFormat* monoSmall_ = nullptr;
    float width_ = 0;
    float height_ = 0;
    UINT dpi_ = 96;
};

} // namespace cr
