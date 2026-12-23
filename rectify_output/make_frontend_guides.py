from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


HERE = Path(__file__).resolve().parent
W, H = 904, 1017


def F(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(Path("C:/Windows/Fonts") / name), size)


def make_bottom_right_guide() -> None:
    preview = Image.open(HERE / "rectified_preview.png").convert("RGB")
    CW, CH = 1600, 1000
    bg = (244, 246, 249)
    ink = (24, 30, 40)
    muted = (86, 99, 115)
    cyan = (0, 145, 175)
    cyan_bright = (0, 220, 255)
    orange = (232, 94, 43)
    orange_bright = (255, 106, 44)
    guide = Image.new("RGB", (CW, CH), bg)
    d = ImageDraw.Draw(guide)

    d.text((56, 34), "右下角按钮与白色弧条 · 几何标注", font=F("msyhbd.ttc", 47), fill=ink)
    d.text((58, 103), "画布 904 × 1017 px · 原点左上，x→右，y→下 · 角度自 +x 轴顺时针", font=F("msyh.ttc", 23), fill=muted)
    d.rounded_rectangle((58, 146, 136, 150), radius=2, fill=orange)

    # Panels.
    for box in [(55, 172, 710, 943), (735, 172, 1547, 943)]:
        d.rounded_rectangle(box, radius=26, fill=(255, 255, 255))
    d.rounded_rectangle((84, 193, 338, 231), radius=19, fill=(255, 238, 229))
    d.text((105, 212), "实际成品 · 4× 放大", font=F("msyhbd.ttc", 19), fill=orange, anchor="lm")

    # Actual zoom: ROI x=760..904, y=850..1017; 4x final = 576 x 668.
    x0, y0, x1, y1 = 760, 850, 904, 1017
    Z = 8
    base = preview.crop((x0, y0, x1, y1)).resize(((x1 - x0) * Z, (y1 - y0) * Z), Image.Resampling.LANCZOS).convert("RGBA")
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)

    def P8(x: float, y: float) -> tuple[int, int]:
        return (int(round((x - x0) * Z)), int(round((y - y0) * Z)))

    C = (836.0, 949.0)
    # Button boundary.
    od.ellipse((*P8(C[0] - 46.5, C[1] - 46.5), *P8(C[0] + 46.5, C[1] + 46.5)), outline=cyan_bright + (235,), width=6)
    # White arc centerline.
    arcpts = []
    for i in range(0, 321):
        th = math.radians(13.1 + (77.2 - 13.1) * i / 320)
        arcpts.append(P8(C[0] + 55.1 * math.cos(th), C[1] + 55.1 * math.sin(th)))
    od.line(arcpts, fill=orange_bright + (245,), width=6, joint="curve")
    # Endpoints.
    for thd in (13.1, 77.2):
        th = math.radians(thd)
        px, py = C[0] + 55.1 * math.cos(th), C[1] + 55.1 * math.sin(th)
        rr = 4.4 * Z
        cc = P8(px, py)
        od.ellipse((cc[0] - rr, cc[1] - rr, cc[0] + rr, cc[1] + rr), fill=(255, 255, 255, 230), outline=orange_bright + (255,), width=5)
    # Center crosshair.
    cc = P8(*C)
    for half, width, col in [(10, 6, cyan_bright + (255,)), (4, 2, (255, 255, 255, 255))]:
        od.line((cc[0] - half * Z, cc[1], cc[0] + half * Z, cc[1]), fill=col, width=width)
        od.line((cc[0], cc[1] - half * Z, cc[0], cc[1] + half * Z), fill=col, width=width)
    od.ellipse((cc[0] - 7 * Z, cc[1] - 7 * Z, cc[0] + 7 * Z, cc[1] + 7 * Z), outline=cyan_bright + (255,), width=5)
    merged = Image.alpha_composite(base, ov).convert("RGB").resize(((x1 - x0) * 4, (y1 - y0) * 4), Image.Resampling.LANCZOS)
    zx, zy = 94, 231
    guide.paste(merged, (zx, zy))
    d = ImageDraw.Draw(guide)
    # Legend.
    lx, ly = 94, 921
    d.ellipse((lx, ly - 6, lx + 13, ly + 7), outline=cyan, width=3)
    d.text((lx + 21, ly), "按钮边界", font=F("msyh.ttc", 20), fill=muted, anchor="lm")
    d.line((lx + 129, ly, lx + 157, ly), fill=orange, width=4)
    d.text((lx + 166, ly), "白弧中心线", font=F("msyh.ttc", 20), fill=muted, anchor="lm")
    d.line((lx + 300, ly - 8, lx + 300, ly + 8), fill=cyan, width=3)
    d.line((lx + 291, ly, lx + 309, ly), fill=cyan, width=3)
    d.text((lx + 320, ly), "共同圆心 C", font=F("msyh.ttc", 20), fill=muted, anchor="lm")

    # Right panel: copy-ready values.
    rx = 775
    d.text((rx, 192), "建议实现值 · design px", font=F("msyhbd.ttc", 25), fill=muted)
    d.text((rx, 235), "共同圆心", font=F("msyh.ttc", 25), fill=muted)
    d.text((rx + 137, 223), "C = (836, 949)", font=F("msyhbd.ttc", 47), fill=ink)
    d.text((rx, 295), "按钮与白弧同心；它不是外框圆角的圆心 (838, 951)。", font=F("msyh.ttc", 22), fill=muted)

    # Button card.
    ax0, ay0, ax1, ay1 = rx, 345, rx + 360, 695
    d.rounded_rectangle((ax0, ay0, ax1, ay1), radius=22, fill=(232, 247, 251))
    d.ellipse((ax0 + 27, ay0 + 27, ax0 + 58, ay0 + 58), fill="#45494A", outline=cyan, width=3)
    d.text((ax0 + 72, ay0 + 25), "编辑按钮", font=F("msyhbd.ttc", 29), fill=ink)
    d.text((ax0 + 25, ay0 + 80), "r = 46.5", font=F("msyhbd.ttc", 55), fill=cyan)
    d.text((ax0 + 264, ay0 + 102), "px", font=F("msyh.ttc", 28), fill=cyan)
    d.text((ax0 + 25, ay0 + 167), "直径 93 px · 正圆，无硬描边", font=F("msyhbd.ttc", 23), fill=ink)
    lines = [
        "外接盒   x 789.5 → 882.5",
        "              y 902.5 → 995.5",
        "右 / 下边距   21.5 / 21.5 px",
        "填充 #45494A · 1 px 微亮内圈",
    ]
    yy = ay0 + 218
    for line in lines:
        d.text((ax0 + 26, yy), line, font=F("msyh.ttc", 21), fill=(46, 67, 79))
        yy += 32

    # Arc card.
    bx0, by0, bx1, by1 = rx + 378, 345, rx + 740, 695
    d.rounded_rectangle((bx0, by0, bx1, by1), radius=22, fill=(255, 242, 235))
    # arc glyph
    d.arc((bx0 + 20, by0 + 19, bx0 + 66, by0 + 65), 5, 95, fill=orange, width=6)
    d.text((bx0 + 75, by0 + 24), "白色弧条", font=F("msyhbd.ttc", 29), fill=ink)
    d.text((bx0 + 23, by0 + 80), "R = 55.1", font=F("msyhbd.ttc", 55), fill=orange)
    d.text((bx0 + 280, by0 + 102), "px", font=F("msyh.ttc", 28), fill=orange)
    d.text((bx0 + 24, by0 + 167), "描边宽 9.2 px · 圆头端帽", font=F("msyhbd.ttc", 23), fill=ink)
    lines = [
        "θ  13.1° → 77.2°（屏幕顺时针）",
        "扫过 64.1° · 弦长 58.5 px",
        "内缘 50.5 / 外缘 59.7 px",
        "与按钮外缘净距 4.0 px",
    ]
    yy = by0 + 218
    for line in lines:
        d.text((bx0 + 25, yy), line, font=F("msyh.ttc", 21), fill=(96, 57, 41))
        yy += 32

    # Dark code block with the exact SVG geometry.
    cx0, cy0, cx1, cy1 = rx, 715, rx + 740, 906
    d.rounded_rectangle((cx0, cy0, cx1, cy1), radius=20, fill=(25, 33, 43))
    d.text((cx0 + 24, cy0 + 16), "SVG · viewBox=\"0 0 904 1017\"", font=F("msyhbd.ttc", 19), fill=(143, 211, 227))
    mono = F("consola.ttf", 28)
    d.text((cx0 + 24, cy0 + 51), "M 889.666 961.488", font=mono, fill=(236, 241, 246))
    d.text((cx0 + 24, cy0 + 86), "A 55.1 55.1 0 0 1 848.207 1002.731", font=mono, fill=(236, 241, 246))
    d.text((cx0 + 24, cy0 + 139), "stroke=\"#F5F8F9\"  stroke-width=\"9.2\"  stroke-linecap=\"round\"", font=F("consola.ttf", 20), fill=(255, 154, 113))
    d.text((cx0 + 24, cy0 + 168), "fill=\"none\"  ·  start P1 (889.666, 961.488)  ·  end P2 (848.207, 1002.731)", font=F("msyh.ttc", 17), fill=(176, 190, 204))

    guide.save(HERE / "bottom_right_geometry.png", optimize=True)


def make_layout_overlay() -> None:
    """Full-card QA overlay with the measured/simple control boxes and circles."""
    preview = Image.open(HERE / "rectified_preview.png").convert("RGB")
    S = 2
    CW, CH = W * S, H * S
    base = preview.resize((CW, CH), Image.Resampling.LANCZOS).convert("RGBA")
    ov = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    cyan = (0, 219, 255, 235)
    lime = (100, 246, 155, 235)
    orange = (255, 135, 60, 240)
    yellow = (255, 219, 94, 235)

    def rect(box, color, radius=0, width=3):
        x0, y0, x1, y1 = [v * S for v in box]
        if radius:
            d.rounded_rectangle((x0, y0, x1, y1), radius=radius * S, outline=color, width=width)
        else:
            d.rectangle((x0, y0, x1, y1), outline=color, width=width)

    def label(x, y, text, color):
        f = F("msyhbd.ttc", 23)
        bb = d.textbbox((0, 0), text, font=f)
        w, h = bb[2] - bb[0], bb[3] - bb[1]
        px, py = x * S, y * S
        d.rounded_rectangle((px - 8, py - 5, px + w + 8, py + h + 9), radius=9, fill=(18, 24, 32, 215), outline=color, width=2)
        d.text((px, py), text, font=f, fill=color)

    # Global outer frame radius (outline only; display is inside the rounded card).
    d.rounded_rectangle((2 * S, 2 * S, (W - 2) * S, (H - 2) * S), radius=64 * S, outline=(255, 185, 74, 220), width=3)
    # Inner portrait.
    rect((59.4, 118, 845, 882.5), lime, radius=10)
    # Traffic pill & dots.
    rect((46, 43, 132, 91), cyan, radius=24)
    # Undo circle.
    d.ellipse((552 * S, 21 * S, 645 * S, 114 * S), outline=cyan, width=3)
    # Share pill.
    rect((670.5, 20.5, 882.8, 114.4), cyan, radius=47)
    # Dock.
    rect((21.5, 902.75, 364.7, 996.25), cyan, radius=47)
    # Bottom-right button + arc.
    d.ellipse(((836 - 46.5) * S, (949 - 46.5) * S, (836 + 46.5) * S, (949 + 46.5) * S), outline=cyan, width=3)
    pts = []
    for i in range(161):
        th = math.radians(13.1 + (77.2 - 13.1) * i / 160)
        pts.append(((836 + 55.1 * math.cos(th)) * S, (949 + 55.1 * math.sin(th)) * S))
    d.line(pts, fill=orange, width=4, joint="curve")
    cx, cy = 836 * S, 949 * S
    d.line((cx - 13 * S, cy, cx + 13 * S, cy), fill=yellow, width=4)
    d.line((cx, cy - 13 * S, cx, cy + 13 * S), fill=yellow, width=4)
    # Labels.
    label(150, 46, "traffic pill", cyan)
    label(374, 905, "dock", cyan)
    label(80, 131, "inner portrait", lime)
    label(585, 906, "compose + white arc", orange)
    label(70, 12, "outer R66", (255, 196, 98, 255))
    out = Image.alpha_composite(base, ov).convert("RGB")
    out.save(HERE / "ui_layout_overlay.png", optimize=True)


if __name__ == "__main__":
    make_bottom_right_guide()
    make_layout_overlay()
    print("saved bottom_right_geometry.png and ui_layout_overlay.png")
