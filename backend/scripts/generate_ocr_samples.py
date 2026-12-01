"""
Sinh ảnh mẫu để thử OCR (Phase 4.2) — bong bóng thoại tự vẽ bằng Pillow + font CJK của Windows.

Chạy (từ thư mục backend):
    .venv\\Scripts\\python scripts\\generate_ocr_samples.py

Kết quả: test-pages/ocr-samples/*.png + samples.json ("đáp án" để chấm độ chính xác).

Mỗi ảnh giống một vùng user khoanh quanh bong bóng thoại rồi chụp ở màn hình dpr = 1
(chữ ~22–28 px). Có thêm 1 ảnh chữ nhỏ (14 px) để xem OCR có cần phóng to ảnh không.
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "test-pages" / "ocr-samples"
FONTS = {
    "ja": "C:/Windows/Fonts/YuGothM.ttc",
    "ko": "C:/Windows/Fonts/malgun.ttf",
    "zh": "C:/Windows/Fonts/ARIALUNI.TTF",  # Arial Unicode MS: có đủ chữ Trung giản thể
}


def bubble(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    """Nền giấy hơi xám + bong bóng elip trắng viền đen (giống ảnh chụp từ trang truyện)."""
    image = Image.new("RGB", (width, height), (236, 236, 232))
    draw = ImageDraw.Draw(image)
    draw.ellipse((6, 6, width - 6, height - 6), fill="white", outline="black", width=3)
    return image, draw


def horizontal(lang: str, lines: list[str], size: int, width: int, height: int) -> Image.Image:
    image, draw = bubble(width, height)
    font = ImageFont.truetype(FONTS[lang], size)
    line_height = int(size * 1.35)
    top = (height - line_height * len(lines)) // 2
    for i, line in enumerate(lines):
        line_width = draw.textlength(line, font=font)
        draw.text(((width - line_width) / 2, top + i * line_height), line, font=font, fill="black")
    return image


def vertical(lang: str, columns: list[str], size: int, width: int, height: int) -> Image.Image:
    """Chữ dọc kiểu manga: mỗi cột đọc từ trên xuống, các cột xếp từ PHẢI sang trái."""
    image, draw = bubble(width, height)
    font = ImageFont.truetype(FONTS[lang], size)
    column_gap = int(size * 1.4)
    total = column_gap * len(columns)
    right = (width + total) // 2 - column_gap
    for col, text in enumerate(columns):
        x = right - col * column_gap
        top = (height - size * len(text)) // 2
        for row, char in enumerate(text):
            # Dấu câu chữ dọc (！？…) vẽ thẳng — đủ dùng cho ảnh test.
            draw.text((x, top + row * size), char, font=font, fill="black")
    return image


SAMPLES = [
    # file, ngôn ngữ, hàm vẽ, tham số, đáp án (theo thứ tự đọc)
    ("ja_horizontal.png", "ja", horizontal, (["待って〜", "おはよう！"], 28, 300, 150), ["待って〜", "おはよう！"]),
    ("ja_vertical.png", "ja", vertical, (["おはよう！", "元気？"], 28, 200, 260), ["おはよう！", "元気？"]),
    ("ko_bubble.png", "ko", horizontal, (["안녕하세요!", "오랜만이에요."], 26, 320, 150), ["안녕하세요!", "오랜만이에요."]),
    ("zh_bubble.png", "zh", horizontal, (["你好！", "好久不见。"], 28, 280, 150), ["你好！", "好久不见。"]),
    ("ja_small.png", "ja", horizontal, (["遅刻するぞ！"], 14, 140, 60), ["遅刻するぞ！"]),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = []
    for name, lang, draw_fn, args, expected in SAMPLES:
        draw_fn(lang, *args).save(OUT / name)
        manifest.append({"file": name, "lang": lang, "vertical": draw_fn is vertical, "expected": expected})
    (OUT / "samples.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {len(manifest)} samples to {OUT}")


if __name__ == "__main__":
    main()
