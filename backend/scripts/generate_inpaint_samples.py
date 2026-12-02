"""
Sinh ảnh mẫu KHÓ để đo xoá chữ (Phase 8.3) — mỗi mẫu có 2 bản: có chữ và "sạch" (cùng nền, không chữ).

Chạy (từ thư mục backend):
    .venv\\Scripts\\python scripts\\generate_inpaint_samples.py

Kết quả: test-pages/inpaint-samples/<tên>.png, <tên>_clean.png + samples.json.
Bản "sạch" là đáp án: xoá chữ tốt = ảnh kết quả gần bản sạch (scripts/inpaint_try.py --hard chấm điểm).

Các tình huống (tự vẽ, không dùng ảnh truyện có bản quyền):
  tight_bubble  chữ sát viền bong bóng (viền dễ bị xoá nhầm)
  gradient      bong bóng tô chuyển màu xám → trắng
  screentone    khung chấm screentone, chữ đen viền trắng (kiểu chữ dẫn truyện)
  dark_box      khung nền đen, chữ trắng
  hatching      chữ đè lên nét gạch chéo (giống chữ đè tranh)
  pastel        bong bóng màu nhạt kiểu manhwa, chữ Hàn
"""

import json
from collections.abc import Callable
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "test-pages" / "inpaint-samples"
FONTS = {
    "ja": "C:/Windows/Fonts/YuGothM.ttc",
    "ko": "C:/Windows/Fonts/malgun.ttf",
}

Painter = Callable[[], Image.Image]


def text_center(
    image: Image.Image,
    lang: str,
    lines: list[str],
    size: int,
    fill: str = "black",
    stroke: tuple[int, str] | None = None,
) -> None:
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(FONTS[lang], size)
    line_height = int(size * 1.3)
    top = (image.height - line_height * len(lines)) // 2
    for i, line in enumerate(lines):
        width = draw.textlength(line, font=font)
        kwargs = {"stroke_width": stroke[0], "stroke_fill": stroke[1]} if stroke else {}
        draw.text(((image.width - width) / 2, top + i * line_height), line, font=font, fill=fill, **kwargs)


def tight_bubble() -> Image.Image:
    image = Image.new("RGB", (220, 110), (236, 236, 232))
    ImageDraw.Draw(image).ellipse((4, 4, 216, 106), fill="white", outline="black", width=3)
    return image


def gradient() -> Image.Image:
    image = Image.new("RGB", (300, 160), (236, 236, 232))
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).ellipse((6, 6, 294, 154), fill=255)
    shade = Image.new("RGB", image.size)
    draw = ImageDraw.Draw(shade)
    for y in range(image.height):
        value = int(170 + 85 * y / (image.height - 1))  # 170 (trên) → 255 (dưới)
        draw.line((0, y, image.width, y), fill=(value, value, value))
    image.paste(shade, (0, 0), mask)
    ImageDraw.Draw(image).ellipse((6, 6, 294, 154), outline="black", width=3)
    return image


def screentone() -> Image.Image:
    image = Image.new("RGB", (320, 120), "white")
    draw = ImageDraw.Draw(image)
    for y in range(0, image.height, 6):
        for x in range(3 * ((y // 6) % 2), image.width, 6):
            draw.ellipse((x, y, x + 2, y + 2), fill=(90, 90, 90))
    draw.rectangle((0, 0, image.width - 1, image.height - 1), outline="black", width=3)
    return image


def dark_box() -> Image.Image:
    image = Image.new("RGB", (300, 110), (20, 20, 24))
    ImageDraw.Draw(image).rectangle((0, 0, 299, 109), outline=(200, 200, 200), width=2)
    return image


def hatching() -> Image.Image:
    image = Image.new("RGB", (300, 150), (245, 243, 238))
    draw = ImageDraw.Draw(image)
    for x in range(-150, 300, 9):
        draw.line((x, 0, x + 150, 150), fill=(150, 150, 150), width=1)
    return image


def pastel() -> Image.Image:
    image = Image.new("RGB", (320, 150), (210, 225, 240))
    ImageDraw.Draw(image).rounded_rectangle((8, 8, 312, 142), radius=40, fill=(255, 236, 214), outline=(150, 110, 80), width=2)
    return image


SAMPLES: list[tuple[str, str, Painter, dict]] = [
    ("tight_bubble", "ja", tight_bubble, {"lines": ["待ってくれよ！", "おはよう！"], "size": 26}),
    ("gradient", "ja", gradient, {"lines": ["どうして…", "ここにいるの？"], "size": 28}),
    ("screentone", "ja", screentone, {"lines": ["その日、すべてが", "変わった。"], "size": 28, "stroke": (3, "white")}),
    ("dark_box", "ja", dark_box, {"lines": ["三年後——"], "size": 34, "fill": "white"}),
    ("hatching", "ja", hatching, {"lines": ["ドドドド"], "size": 44}),
    ("pastel", "ko", pastel, {"lines": ["정말 고마워!", "다음에 또 보자."], "size": 26, "fill": (40, 30, 30)}),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = []
    for name, lang, painter, text in SAMPLES:
        clean = painter()
        clean.save(OUT / f"{name}_clean.png")
        with_text = clean.copy()
        text_center(with_text, lang, **text)
        with_text.save(OUT / f"{name}.png")
        manifest.append({"file": f"{name}.png", "clean": f"{name}_clean.png", "lang": lang})
    (OUT / "samples.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {len(manifest)} samples to {OUT}")


if __name__ == "__main__":
    main()
