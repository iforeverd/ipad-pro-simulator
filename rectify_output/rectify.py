from __future__ import annotations

import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


HERE = Path(__file__).resolve().parent
SOURCE = HERE / "source.png"

# Geometry measured in the source image (1082 x 1250).
# Outer rounded frame: intersections of the four fitted border-highlight lines:
#   top    y =  0.149927 x +   21.0232
#   bottom y =  0.167605 x + 1012.8845
#   left   x = -0.171287 y +  194.1788
#   right  x = -0.117646 y + 1058.5251
OUTER_RIDGE_QUAD = np.float64(
    [
        [185.8061946, 48.88056534],   # top-left
        [1037.74768729, 176.60959751],  # top-right
        [921.19903428, 1167.28206414],  # bottom-right
        [20.10759267, 1016.25463307],   # bottom-left
    ]
)

# Final card size. The rounded-rectangle border-radius is 66 px.
W, H, R_OUTER = 904, 1017, 66.0
CANVAS_BG = (244, 246, 249)
PREVIEW_BG = (222, 226, 232)

# Inner portrait (additional output). Lines were measured independently in
# the coordinates of the rectified card, then intersected with the outer
# homography. y = a*x+b for horizontal lines; x = a*y+b for vertical lines.
INNER_LINES = {
    "left": (-1.68015726e-03, 59.8644369),
    "right": (-1.06966677e-03, 845.143907),
    "top": (-6.41737578e-04, 118.326589),
    "bottom": (-2.35334728e-03, 883.075852),
}
PORTRAIT_W, PORTRAIT_H, PORTRAIT_R, PORTRAIT_INSET = 786, 765, 10.0, 2.0


def read_bgr(path: Path) -> np.ndarray:
    return cv2.imdecode(np.fromfile(str(path), dtype=np.uint8), cv2.IMREAD_COLOR)


def save_png(path: Path, rgb: np.ndarray) -> None:
    ok, buf = cv2.imencode(".png", cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
    if not ok:
        raise RuntimeError(f"PNG encoding failed: {path}")
    buf.tofile(str(path))


def rounded_rect_alpha(width: int, height: int, radius: float) -> np.ndarray:
    """Anti-aliased coverage for a rounded rectangle spanning [0,w] x [0,h]."""
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    px, py = xx + 0.5, yy + 0.5
    qx = np.abs(px - width / 2) - (width / 2 - radius)
    qy = np.abs(py - height / 2) - (height / 2 - radius)
    sdf = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2)
    sdf += np.minimum(np.maximum(qx, qy), 0) - radius
    return np.clip(0.5 - sdf, 0.0, 1.0).astype(np.float32)


def warp_rgba(src_bgr: np.ndarray, matrix: np.ndarray, width: int, height: int, radius: float) -> Image.Image:
    # Lanczos keeps the original soft rendering; no generative detail is added.
    warped = cv2.warpPerspective(
        src_bgr,
        matrix,
        (width, height),
        flags=cv2.INTER_LANCZOS4,
        borderMode=cv2.BORDER_REPLICATE,
    )
    alpha = rounded_rect_alpha(width, height, radius)
    rgba = np.dstack(
        [
            warped[:, :, ::-1],
            np.clip(alpha * 255.0 + 0.5, 0, 255).astype(np.uint8),
        ]
    )
    return Image.fromarray(rgba, "RGBA")


def composite(rgba: Image.Image, bg: tuple[int, int, int]) -> Image.Image:
    base = Image.new("RGB", rgba.size, bg)
    base.paste(rgba, (0, 0), rgba.getchannel("A"))
    return base


def line_intersection(l1: np.ndarray, l2: np.ndarray) -> np.ndarray:
    p = np.cross(l1, l2)
    return p[:2] / p[2]


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(Path("C:/Windows/Fonts") / name), size)


def main() -> None:
    HERE.mkdir(exist_ok=True)
    src = read_bgr(SOURCE)
    assert src is not None and src.shape[:2] == (1250, 1082)

    # ---- Outer card: projective rectification -------------------------------
    # The highlight centerline is 2 px inside the final canvas on each side.
    dst_ridge = np.float64([[2, 2], [W - 2, 2], [W - 2, H - 2], [2, H - 2]])
    M = cv2.getPerspectiveTransform(
        OUTER_RIDGE_QUAD.astype(np.float32), dst_ridge.astype(np.float32)
    ).astype(np.float64)
    card = warp_rgba(src, M, W, H, R_OUTER)
    card.save(HERE / "rectified_card.png", optimize=True)

    preview = composite(card, PREVIEW_BG)
    preview.save(HERE / "rectified_preview.png", optimize=True)

    # ---- Inner portrait (additional) ----------------------------------------
    def hline(co: tuple[float, float]) -> np.ndarray:
        return np.array([co[0], -1.0, co[1]])

    def vline(co: tuple[float, float]) -> np.ndarray:
        return np.array([1.0, -co[0], -co[1]])

    top, bottom = hline(INNER_LINES["top"]), hline(INNER_LINES["bottom"])
    left, right = vline(INNER_LINES["left"]), vline(INNER_LINES["right"])
    inner_quad = np.float64(
        [
            line_intersection(top, left),
            line_intersection(top, right),
            line_intersection(bottom, right),
            line_intersection(bottom, left),
        ]
    )
    pi = PORTRAIT_INSET
    # Put the measured photo boundary just OUTSIDE the output rectangle, so the
    # dark frame/outline does not leak into the portrait's edges.
    dst_inner = np.float64(
        [
            [-pi, -pi],
            [PORTRAIT_W + pi, -pi],
            [PORTRAIT_W + pi, PORTRAIT_H + pi],
            [-pi, PORTRAIT_H + pi],
        ]
    )
    M_inner_in_card = cv2.getPerspectiveTransform(
        inner_quad.astype(np.float32), dst_inner.astype(np.float32)
    ).astype(np.float64)
    M_inner = M_inner_in_card @ M
    portrait = warp_rgba(
        src, M_inner, PORTRAIT_W, PORTRAIT_H, PORTRAIT_R
    )
    portrait.save(HERE / "rectified_portrait.png", optimize=True)
    portrait_preview = composite(portrait, PREVIEW_BG)
    portrait_preview.save(HERE / "rectified_portrait_preview.png", optimize=True)

    # ---- Annotated measurement guide ----------------------------------------
    CW, CH = 1600, 1000
    guide = Image.new("RGBA", (CW, CH), CANVAS_BG + (255,))
    d = ImageDraw.Draw(guide)

    ink = (23, 29, 39, 255)
    muted = (87, 99, 114, 255)
    accent = (232, 94, 43, 255)
    accent_soft = (255, 239, 231, 255)
    white = (255, 255, 255, 255)

    # Add subtle shadow behind the rectified card.
    shadow = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    px, py, pw, ph = 68, 184, 520, 585
    sd.rounded_rectangle((px - 10, py - 6, px + pw + 10, py + ph + 14), radius=34, fill=(25, 38, 55, 78))
    shadow = shadow.filter(ImageFilter.GaussianBlur(22))
    guide = Image.alpha_composite(guide, shadow)
    guide_rgb = Image.new("RGB", (CW, CH), CANVAS_BG)
    guide_rgb.paste(guide, (0, 0), guide.getchannel("A"))
    guide = guide_rgb.convert("RGBA")
    d = ImageDraw.Draw(guide)

    f_title = font("msyhbd.ttc", 50)
    f_sub = font("msyh.ttc", 24)
    f_cap = font("msyhbd.ttc", 27)
    f_cap2 = font("msyhbd.ttc", 28)
    f_small = font("msyh.ttc", 21)
    f_label = font("msyh.ttc", 24)
    f_big = font("msyhbd.ttc", 76)
    f_row = font("msyh.ttc", 22)
    f_rowb = font("msyhbd.ttc", 24)

    d.text((68, 39), "矩形矫正与圆角测量", font=f_title, fill=ink)
    d.text((70, 110), "以最外层深色圆角卡片为基准 · 透视矫正 + 四角圆弧拟合", font=f_sub, fill=muted)
    d.rounded_rectangle((70, 153, 137, 157), radius=2, fill=accent)

    # Resized full preview (opaque, so it blends with the matching canvas color).
    preview_guide = composite(card, CANVAS_BG).resize((pw, ph), Image.Resampling.LANCZOS)
    guide.paste(preview_guide.convert("RGBA"), (px, py))
    d = ImageDraw.Draw(guide)
    d.text((328, 790), "矫正后 · 904 × 1017 px", font=f_cap, fill=ink, anchor="mm")
    d.text((328, 834), "外轮廓圆角  R ≈ 66 px", font=f_cap2, fill=accent, anchor="mm")

    # Right measurement panel.
    panel = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    pd = ImageDraw.Draw(panel)
    pd.rounded_rectangle((680, 166, 1540, 930), radius=28, fill=(255, 255, 255, 255))
    guide = Image.alpha_composite(guide, panel)
    d = ImageDraw.Draw(guide)
    d.rounded_rectangle((720, 190, 936, 226), radius=18, fill=accent_soft)
    d.text((744, 207), "局部测量 · 4× 放大", font=font("msyhbd.ttc", 18), fill=accent, anchor="lm")

    # 4x zoom of the top-left corner, then draw a crisp orange fitted arc.
    crop_side_final = 120
    zoom = 4
    big_zoom = 6
    base_zoom = (
        composite(card, CANVAS_BG)
        .crop((0, 0, crop_side_final, crop_side_final))
        .resize((crop_side_final * big_zoom, crop_side_final * big_zoom), Image.Resampling.LANCZOS)
        .convert("RGBA")
    )
    overlay = Image.new("RGBA", base_zoom.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    rr = int(round(R_OUTER * big_zoom))
    od.arc((0, 0, 2 * rr, 2 * rr), 180, 270, fill=accent[:3] + (255,), width=26)
    # White under-stroke makes the orange arc legible over both dark frame and light backing.
    under = Image.new("RGBA", base_zoom.size, (0, 0, 0, 0))
    ud = ImageDraw.Draw(under)
    ud.arc((0, 0, 2 * rr, 2 * rr), 180, 270, fill=(255, 255, 255, 175), width=42)
    base_zoom = Image.alpha_composite(base_zoom, under)
    base_zoom = Image.alpha_composite(base_zoom, overlay)
    zoomed = base_zoom.convert("RGB").resize((crop_side_final * zoom, crop_side_final * zoom), Image.Resampling.LANCZOS)
    zx, zy = 720, 248
    guide.paste(zoomed.convert("RGBA"), (zx, zy))
    d = ImageDraw.Draw(guide)
    # Re-draw panel edges covered by paste (zoom stays inside panel bounds).
    d.text((zx, zy + crop_side_final * zoom + 18), "橙色弧线：外轮廓拟合（R = 66 px）", font=f_small, fill=muted)

    # Key statistics.
    sx = 1238
    d.text((sx, 254), "外轮廓圆角半径", font=f_label, fill=muted)
    d.text((sx - 2, 289), "≈ 66 px", font=f_big, fill=accent)
    d.text((sx, 400), "透明蒙版 / 实体卡片的边界", font=f_small, fill=muted)
    d.line((sx, 444, 1508, 444), fill=(222, 227, 234, 255), width=2)

    rows = [
        ("描边中线半径", "≈ 64 px"),
        ("占矫正后宽度", "7.3%"),
        ("占矫正后高度", "6.5%"),
        ("圆心位置", "(66, 66) px"),
    ]
    yy = 467
    for label, value in rows:
        d.text((sx, yy), label, font=f_row, fill=ink)
        color = accent if label == "描边中线半径" else ink
        d.text((1508, yy), value, font=f_rowb, fill=color, anchor="ra")
        yy += 49

    # Measurement notes.
    notes = [
        "测量口径：先拟合四条描边直线求交并做透视单应，再量测四角的圆弧。",
        "源图边缘有约 3–4 px 的柔化过渡：描边中线约 64 px，外轮廓约 66 px。",
        "四角受透视与源图绘制影响略有波动；在 904 × 1017 px 输出中建议取 R = 66 px。",
    ]
    ny = 792
    for line in notes:
        d.text((720, ny), line, font=f_small, fill=muted)
        ny += 37

    guide.convert("RGB").save(HERE / "corner_radius_guide.png", optimize=True)

    # ---- Numeric report -----------------------------------------------------
    # Ridge-centerline ellipse fits in the intermediate 900 x 1000 rectified
    # frame (x semi-axis, y semi-axis). y was scaled by 1013/1000 for the final
    # 904 x 1017 card, then the measured outward stroke offset (about 2 px) is
    # added to obtain the outside radius.
    fit_old = {
        "top_left": (64.225, 66.588),
        "top_right": (63.257, 61.965),
        "bottom_right": (64.378, 63.848),
        "bottom_left": (64.050, 59.882),
    }
    y_scale = 1013.0 / 1000.0
    fit_final = {k: (round(v[0], 2), round(v[1] * y_scale, 2)) for k, v in fit_old.items()}
    mean_rx = float(np.mean([v[0] for v in fit_old.values()]))
    mean_ry_final = float(np.mean([v[1] * y_scale for v in fit_old.values()]))

    report = {
        "reference": "最外层深色圆角卡片（外轮廓）",
        "source": {"file": "source.png", "width": 1082, "height": 1250},
        "outer_ridge_quad_source_px": OUTER_RIDGE_QUAD.round(3).tolist(),
        "homography_source_to_rectified": M.round(8).tolist(),
        "rectified_output_px": {"width": W, "height": H},
        "corner_radius_px": {
            "outer_edge": R_OUTER,
            "stroke_centerline_mean": round((mean_rx + mean_ry_final) / 2, 2),
            "stroke_centerline_x_semiaxis_mean": round(mean_rx, 2),
            "stroke_centerline_y_semiaxis_mean": round(mean_ry_final, 2),
            "per_corner_ridge_semiaxes_xy_px": fit_final,
            "percent_of_width": round(R_OUTER / W * 100, 1),
            "percent_of_height": round(R_OUTER / H * 100, 1),
            "note": "外轮廓半径由描边中心线拟合值加约 2 px 柔边外扩得到；建议报 R≈66 px。源图四角略有偏差，四角外轮廓约在 63–69.5 px 范围。",
        },
        "inner_portrait": {
            "virtual_quad_in_rectified_card_px": inner_quad.round(2).tolist(),
            "output_px": {"width": PORTRAIT_W, "height": PORTRAIT_H},
            "mask_radius_px": PORTRAIT_R,
            "note": "附加输出。内人像为近似方形，圆角较小且四角不规则，故其蒙版半径取统一的 10 px。",
        },
    }
    (HERE / "measurements.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report["corner_radius_px"], ensure_ascii=False, indent=2))
    print("inner_quad", inner_quad)
    print("saved:", *(p.name for p in sorted(HERE.iterdir())))


if __name__ == "__main__":
    main()
