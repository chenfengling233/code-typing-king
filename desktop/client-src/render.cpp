#include "render.h"
#include "dpi.h"
#include <algorithm>

namespace cr {

template <class T>
static void safeRelease(T*& p) {
    if (p) {
        p->Release();
        p = nullptr;
    }
}

bool Renderer::init(HWND hwnd) {
    if (FAILED(D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED, &factory_))) return false;
    if (FAILED(DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED, __uuidof(IDWriteFactory),
                                   reinterpret_cast<IUnknown**>(&write_)))) return false;

    auto mk = [&](const wchar_t* font, float size, DWRITE_FONT_WEIGHT weight, IDWriteTextFormat** out) {
        write_->CreateTextFormat(font, nullptr, weight, DWRITE_FONT_STYLE_NORMAL, DWRITE_FONT_STRETCH_NORMAL,
                                 size, L"zh-cn", out);
        if (*out) {
            (*out)->SetWordWrapping(DWRITE_WORD_WRAPPING_WRAP);
            (*out)->SetLineSpacing(DWRITE_LINE_SPACING_METHOD_DEFAULT, 1.0f, 1.0f);
        }
    };
    mk(L"Microsoft YaHei UI", 18.0f, DWRITE_FONT_WEIGHT_BOLD, &ui_);
    mk(L"Microsoft YaHei UI", 13.0f, DWRITE_FONT_WEIGHT_BOLD, &small_);
    mk(L"Microsoft YaHei UI", 11.0f, DWRITE_FONT_WEIGHT_BOLD, &tiny_);
    mk(L"Microsoft YaHei UI", 36.0f, DWRITE_FONT_WEIGHT_BOLD, &h1_);
    mk(L"Microsoft YaHei UI", 24.0f, DWRITE_FONT_WEIGHT_BOLD, &h2_);
    mk(L"Consolas", 18.0f, DWRITE_FONT_WEIGHT_BOLD, &mono_);
    mk(L"Consolas", 14.0f, DWRITE_FONT_WEIGHT_BOLD, &monoSmall_);

    RECT rc;
    GetClientRect(hwnd, &rc);
    dpi_ = DpiForWindowSafe(hwnd);
    if (!dpi_) dpi_ = 96;
    width_ = (rc.right - rc.left) * 96.0f / dpi_;
    height_ = (rc.bottom - rc.top) * 96.0f / dpi_;

    D2D1_SIZE_U size = D2D1::SizeU(rc.right - rc.left, rc.bottom - rc.top);
    if (FAILED(factory_->CreateHwndRenderTarget(
            D2D1::RenderTargetProperties(D2D1_RENDER_TARGET_TYPE_DEFAULT,
                                         D2D1::PixelFormat(DXGI_FORMAT_UNKNOWN, D2D1_ALPHA_MODE_UNKNOWN),
                                         (float)dpi_, (float)dpi_),
            D2D1::HwndRenderTargetProperties(hwnd, size, D2D1_PRESENT_OPTIONS_IMMEDIATELY),
            &target_))) return false;

    return ui_ && small_ && tiny_ && h1_ && h2_ && mono_ && monoSmall_ && target_;
}

void Renderer::shutdown() {
    safeRelease(target_);
    safeRelease(ui_);
    safeRelease(small_);
    safeRelease(tiny_);
    safeRelease(h1_);
    safeRelease(h2_);
    safeRelease(mono_);
    safeRelease(monoSmall_);
    safeRelease(write_);
    safeRelease(factory_);
}

void Renderer::resize(UINT pxWidth, UINT pxHeight, UINT dpi) {
    if (!target_) return;
    dpi_ = dpi ? dpi : 96;
    width_ = pxWidth * 96.0f / dpi_;
    height_ = pxHeight * 96.0f / dpi_;
    target_->SetDpi((float)dpi_, (float)dpi_);
    target_->Resize(D2D1::SizeU(pxWidth, pxHeight));
}

void Renderer::begin() {
    if (!target_) return;
    target_->BeginDraw();
    target_->SetTransform(D2D1::Matrix3x2F::Identity());
}

void Renderer::end() {
    if (!target_) return;
    HRESULT hr = target_->EndDraw();
    if (hr == D2DERR_RECREATE_TARGET) {
        // Window is recreated on next resize.
    }
}

void Renderer::clear(D2D1_COLOR_F color) {
    if (target_) target_->Clear(color);
}

void Renderer::fillRect(float x, float y, float w, float h, D2D1_COLOR_F color) {
    if (!target_) return;
    ID2D1SolidColorBrush* brush = nullptr;
    target_->CreateSolidColorBrush(color, &brush);
    if (brush) {
        target_->FillRectangle(D2D1::RectF(x, y, x + w, y + h), brush);
        brush->Release();
    }
}

void Renderer::roundRect(float x, float y, float w, float h, float radius,
                         D2D1_COLOR_F fill, D2D1_COLOR_F border) {
    if (!target_) return;
    D2D1_ROUNDED_RECT rr = D2D1::RoundedRect(D2D1::RectF(x, y, x + w, y + h), radius, radius);
    ID2D1SolidColorBrush* brush = nullptr;
    if (fill.a > 0) {
        target_->CreateSolidColorBrush(fill, &brush);
        if (brush) {
            target_->FillRoundedRectangle(rr, brush);
            brush->Release();
            brush = nullptr;
        }
    }
    if (border.a > 0) {
        target_->CreateSolidColorBrush(border, &brush);
        if (brush) {
            target_->DrawRoundedRectangle(rr, brush, 1.0f);
            brush->Release();
        }
    }
}

void Renderer::line(float x1, float y1, float x2, float y2, D2D1_COLOR_F color, float width) {
    if (!target_) return;
    ID2D1SolidColorBrush* brush = nullptr;
    target_->CreateSolidColorBrush(color, &brush);
    if (brush) {
        target_->DrawLine(D2D1::Point2F(x1, y1), D2D1::Point2F(x2, y2), brush, width);
        brush->Release();
    }
}

void Renderer::text(const std::wstring& s, float x, float y, float w, float h,
                    IDWriteTextFormat* fmt, D2D1_COLOR_F color,
                    DWRITE_TEXT_ALIGNMENT align, DWRITE_PARAGRAPH_ALIGNMENT valign) {
    if (!target_ || !fmt || s.empty()) return;
    ID2D1SolidColorBrush* brush = nullptr;
    target_->CreateSolidColorBrush(color, &brush);
    if (!brush) return;
    fmt->SetTextAlignment(align);
    fmt->SetParagraphAlignment(valign);
    target_->DrawTextW(s.c_str(), (UINT32)s.size(), fmt,
                       D2D1::RectF(x, y, x + w, y + h), brush,
                       D2D1_DRAW_TEXT_OPTIONS_CLIP);
    brush->Release();
}

float Renderer::measure(const std::wstring& s, IDWriteTextFormat* fmt) {
    if (!write_ || !fmt || s.empty()) return 0;
    IDWriteTextLayout* layout = nullptr;
    float w = 0;
    if (SUCCEEDED(write_->CreateTextLayout(s.c_str(), (UINT32)s.size(), fmt, 10000.0f, 1000.0f, &layout)) && layout) {
        DWRITE_TEXT_METRICS m{};
        layout->GetMetrics(&m);
        w = m.widthIncludingTrailingWhitespace;
        layout->Release();
    }
    return w;
}

} // namespace cr

