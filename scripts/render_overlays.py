"""
Panta rhei & Entropy — 4K / 1080p 透過数式・日本語字幕オーバーレイ生成スクリプト
Blender Cycles レンダリング映像へ FFmpeg で焼き込むための透過PNG群と overlay_filter.txt を生成する。

実行例:
  python3 scripts/render_overlays.py --out_dir /content/overlays --res_x 3840 --res_y 2160
  python3 scripts/render_overlays.py --test --out_dir /tmp/panta_overlay_test
"""

import argparse
import io
import os
from typing import List, Tuple

import matplotlib
matplotlib.use("Agg")
from matplotlib.figure import Figure
from PIL import Image, ImageDraw, ImageFont


def find_serif_font() -> str:
    candidates = [
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
        "/usr/share/fonts/truetype/noto/NotoSerifCJK-Regular.ttc",
        "/usr/share/fonts/noto-cjk/NotoSerifCJK-Regular.ttc",
        "/System/Library/Fonts/ヒラギノ明朝 ProN.ttc",
        "/System/Library/Fonts/Hiragino Mincho ProN.ttc",
        "/Library/Fonts/Arial Unicode.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return path
    return ""


def render_math_segment(latex: str, color_hex: str, fontsize: int, dpi: int) -> Image.Image:
    """matplotlib mathtext で1つの数式セグメントを透過PNGとして描画する。"""
    fig = Figure(figsize=(8, 1.5), dpi=dpi)
    fig.patch.set_alpha(0.0)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_axis_off()
    ax.patch.set_alpha(0.0)
    ax.text(0.5, 0.5, f"${latex}$", color=color_hex, fontsize=fontsize, ha="center", va="center")

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, transparent=True, bbox_inches="tight", pad_inches=0.06)
    buf.seek(0)
    return Image.open(buf).convert("RGBA")


def compose_math_row(segments: List[Tuple[str, str]], fontsize: int, dpi: int) -> Image.Image:
    """色分けされた複数の数式セグメントを水平方向に連結する。"""
    imgs = [render_math_segment(tex, col, fontsize, dpi) for tex, col in segments]
    total_w = sum(im.width for im in imgs)
    max_h = max(im.height for im in imgs)
    out = Image.new("RGBA", (total_w, max_h), (0, 0, 0, 0))
    x = 0
    for im in imgs:
        y = (max_h - im.height) // 2
        out.paste(im, (x, y), im)
        x += im.width
    return out


def draw_centered_text(draw: ImageDraw.ImageDraw, y: int, text: str, font: ImageFont.FreeTypeFont, fill, width: int, line_gap: int = 16):
    lines = text.split("\n")
    cur_y = y
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        x = (width - tw) // 2
        # 繊細な黒縁シャドウで視認性確保
        draw.text((x, cur_y + 3), line, font=font, fill=(2, 4, 10, 210))
        draw.text((x, cur_y), line, font=font, fill=fill)
        cur_y += th + line_gap


def build_cues():
    """180秒版の全オーバーレイ・キュー定義（開始秒, 終了秒, 配置, タイトル, 数式セグメント, 字幕）"""
    return [
        ("01_title_open", 1.8, 9.5, "center", "Panta rhei & Entropy", None, ""),
        ("02_pro_arrow", 12.5, 22.5, "lower", "", [(r"\frac{d", "#f1f5f9"), (r"S_{\mathrm{universe}}", "#fda4af"), (r"}{dt} > 0", "#f1f5f9")], "万物は流転し、\n宇宙は絶えず無秩序へと向かう。"),
        ("03_act1_eq", 24.5, 32.5, "upper", "1. 必然としての渦", [
            (r"\frac{dS_{\mathrm{local}}}{dt}", "#7dd3fc"),
            (r" = \frac{d_i S}{dt} + ", "#f1f5f9"),
            (r"\frac{d_e S}{dt}", "#fda4af"),
            (r" \leq 0 \;\; (", "#f1f5f9"),
            (r"\frac{d_i S}{dt} \geq 0,\; ", "#f1f5f9"),
            (r"\frac{dS_{\mathrm{universe}}}{dt}", "#fda4af"),
            (r" > 0)", "#f1f5f9"),
        ], ""),
        ("04_act1_cap1", 33.0, 42.0, "lower", "", None, "流れに抗うのではない。\n流れの中でこそ、必然の渦は生まれる。"),
        ("05_act1_cap2", 43.0, 51.5, "lower", "", None, "外へエントロピーを捨てることで、\n局所的な秩序は、一瞬の形を保つ。"),
        ("06_limit_eq", 56.0, 63.0, "center", "", [(r"\lim_{T_{\mathrm{universe}} \to \infty} \frac{\Delta t}{T_{\mathrm{universe}}} = 0", "#f8fafc")], ""),
        ("07_trans12_cap", 63.5, 71.5, "lower", "", None, "果てしない宇宙の時間の中で、\nすれ違う瞬間は、ゼロに等しい。"),
        ("08_ignition_word", 72.0, 76.2, "center", "にもかかわらず、", None, ""),
        ("09_act2_eq", 76.5, 84.5, "upper", "2. 奇跡としての出会い", [
            (r"\int_{t_0}^{t_0+\Delta t} I(", "#f1f5f9"),
            (r"X(t)", "#7dd3fc"),
            (r"; ", "#f1f5f9"),
            (r"Y(t)", "#fcd34d"),
            (r")\,dt > 0", "#f1f5f9"),
        ], ""),
        ("10_act2_cap", 85.0, 94.5, "lower", "", None, "一点の出会いから、\nふたつの流れは互いに響き合い、広がっていく。"),
        ("11_act2_echo", 109.0, 117.0, "lower", "", [
            (r"\int_{t_0}^{t_0+\Delta t} I(", "#f1f5f9"),
            (r"X(t)", "#7dd3fc"),
            (r"; ", "#f1f5f9"),
            (r"Y(t)", "#fcd34d"),
            (r")\,dt > 0", "#f1f5f9"),
        ], ""),
        ("12_trans23_cap", 118.5, 128.5, "lower", "", None, "やがて時は流れ出し、\n交わりの光は静かに小さく、消えていく。"),
        ("13_act3_eq", 136.5, 145.5, "upper", "3. 共鳴の痕跡", [
            (r"I(", "#f1f5f9"),
            (r"X(t)", "#7dd3fc"),
            (r"; ", "#f1f5f9"),
            (r"Y[t_0, t_0+\Delta t]", "#fcd34d"),
            (r") > 0 \quad (t > t_0 + \Delta t)", "#f1f5f9"),
        ], ""),
        ("14_act3_cap", 146.0, 157.0, "lower", "", None, "去った後も、渦の形は元に戻らない。\n新しく通り抜ける流れさえ、かつての記憶を帯びて輝く。"),
        ("15_epi_cap", 165.0, 172.5, "lower", "", None, "万物は流転する。\nそれでも、共鳴の痕跡は消えない。"),
        ("16_epi_title", 173.0, 180.0, "epilogue", "Panta rhei & Entropy", None, ""),
    ]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out_dir", type=str, default="./output/overlays")
    parser.add_argument("--res_x", type=int, default=3840)
    parser.add_argument("--res_y", type=int, default=2160)
    parser.add_argument("--test", action="store_true", help="最初の3枚のみ生成してテストする")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    scale = args.res_y / 1080.0
    dpi = int(150 * scale)

    font_path = find_serif_font()
    if font_path:
        font_title = ImageFont.truetype(font_path, int(68 * scale))
        font_heading = ImageFont.truetype(font_path, int(36 * scale))
        font_cap = ImageFont.truetype(font_path, int(24 * scale))
    else:
        font_title = ImageFont.load_default()
        font_heading = ImageFont.load_default()
        font_cap = ImageFont.load_default()

    cues = build_cues()
    if args.test:
        cues = [cues[0], cues[2], cues[8]]

    filter_lines = []
    input_idx = 1  # 0番はベース動画

    for name, st, ed, pos_mode, title, math_segs, caption in cues:
        canvas = Image.new("RGBA", (args.res_x, args.res_y), (0, 0, 0, 0))
        draw = ImageDraw.Draw(canvas)

        if pos_mode == "upper":
            if title:
                draw_centered_text(draw, int(args.res_y * 0.065), title, font_heading, (248, 250, 252, 255), args.res_x)
            if math_segs:
                m_img = compose_math_row(math_segs, fontsize=22, dpi=dpi)
                canvas.paste(m_img, ((args.res_x - m_img.width) // 2, int(args.res_y * 0.125)), m_img)
        elif pos_mode in ("center", "epilogue"):
            base_y = int(args.res_y * (0.16 if pos_mode == "epilogue" else 0.44))
            if title:
                fnt = font_title if "Panta" in title else font_heading
                col = (254, 243, 199, 255) if "にもかかわらず" in title else (224, 242, 254, 255)
                draw_centered_text(draw, base_y, title, fnt, col, args.res_x)
            if math_segs:
                m_img = compose_math_row(math_segs, fontsize=26, dpi=dpi)
                canvas.paste(m_img, ((args.res_x - m_img.width) // 2, (args.res_y - m_img.height) // 2), m_img)
        elif pos_mode == "lower":
            if math_segs:
                m_img = compose_math_row(math_segs, fontsize=20, dpi=dpi)
                canvas.paste(m_img, ((args.res_x - m_img.width) // 2, int(args.res_y * 0.74)), m_img)
            if caption:
                cap_y = int(args.res_y * (0.83 if math_segs else 0.80))
                draw_centered_text(draw, cap_y, caption, font_cap, (226, 232, 240, 255), args.res_x, line_gap=int(14 * scale))

        out_png = os.path.join(args.out_dir, f"{name}.png")
        canvas.save(out_png)
        print(f"Saved overlay: {out_png}")

        dur = max(0.5, ed - st)
        fade_out_st = max(st, ed - 0.6)
        filter_lines.append(
            f"[{input_idx}:v]format=rgba,fade=t=in:st={st:.2f}:d=0.6:alpha=1,fade=t=out:st={fade_out_st:.2f}:d=0.6:alpha=1[ov{input_idx}];"
        )
        input_idx += 1

    # FFmpeg オーバーレイ連結スクリプト書き出し
    script_path = os.path.join(args.out_dir, "overlay_filter.txt")
    chain = list(filter_lines)
    prev = "[0:v]"
    for idx in range(1, input_idx):
        out_tag = "[vout]" if idx == input_idx - 1 else f"[v{idx}]"
        chain.append(f"{prev}[ov{idx}]overlay=0:0:shortest=1{out_tag};")
        prev = out_tag
    with open(script_path, "w", encoding="utf-8") as f:
        f.write("\n".join(chain).rstrip(";") + "\n")
    print(f"Saved FFmpeg filter script: {script_path}")


if __name__ == "__main__":
    main()
