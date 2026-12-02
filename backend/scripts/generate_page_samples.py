"""
Sinh ảnh mẫu NHIỀU bong bóng trong một vùng (Phase 9.1) — để đo gom dòng thành khối + thứ tự đọc.

Chạy (từ thư mục backend):
    .venv\\Scripts\\python scripts\\generate_page_samples.py

Kết quả: test-pages/page-samples/*.png + samples.json, mỗi mẫu có `blocks` = các bong bóng
THEO ĐÚNG THỨ TỰ ĐỌC, mỗi bong bóng là danh sách dòng (cột, với chữ dọc) theo thứ tự đọc.

  ja_page     trang manga: 4 bong bóng chữ dọc, đọc phải → trái, trên → dưới
  ko_webtoon  dải webtoon: 3 bong bóng chữ ngang so le trái/phải, đọc trên → dưới
  zh_panels   2 khung cạnh nhau, chữ ngang, đọc trái → phải, rồi 1 bong bóng dưới
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "test-pages" / "page-samples"
FONTS = {
    "ja": "C:/Windows/Fonts/YuGothM.ttc",
    "ko": "C:/Windows/Fonts/malgun.ttf",
    "zh": "C:/Windows/Fonts/ARIALUNI.TTF",
}


def page(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGB", (width, height), (240, 238, 232))
    draw = ImageDraw.Draw(image)
    # Vài nét "tranh" để trang không trống trơn.
    for x in range(0, width, 37):
        draw.line((x, height - 40, x + 20, height - 10), fill=(120, 120, 120), width=2)
    return image, draw


def vertical_bubble(draw: ImageDraw.ImageDraw, lang: str, center: tuple[int, int], columns: list[str], size: int) -> None:
    font = ImageFont.truetype(FONTS[lang], size)
    gap = int(size * 1.4)
    tallest = max(len(c) for c in columns) * size
    width = gap * len(columns)
    cx, cy = center
    draw.ellipse((cx - width // 2 - 26, cy - tallest // 2 - 26, cx + width // 2 + 26, cy + tallest // 2 + 26), fill="white", outline="black", width=3)
    right = cx + width // 2 - gap + (gap - size) // 2
    for col, text in enumerate(columns):  # cột đầu tiên ở BÊN PHẢI
        x = right - col * gap
        top = cy - tallest // 2
        for row, char in enumerate(text):
            draw.text((x, top + row * size), char, font=font, fill="black")


def horizontal_bubble(draw: ImageDraw.ImageDraw, lang: str, center: tuple[int, int], lines: list[str], size: int) -> None:
    font = ImageFont.truetype(FONTS[lang], size)
    line_height = int(size * 1.35)
    widest = max(draw.textlength(line, font=font) for line in lines)
    height = line_height * len(lines)
    cx, cy = center
    draw.ellipse((cx - widest / 2 - 30, cy - height / 2 - 22, cx + widest / 2 + 30, cy + height / 2 + 22), fill="white", outline="black", width=3)
    for i, line in enumerate(lines):
        w = draw.textlength(line, font=font)
        draw.text((cx - w / 2, cy - height / 2 + i * line_height), line, font=font, fill="black")


def ja_page() -> tuple[Image.Image, list[list[str]]]:
    image, draw = page(560, 520)
    blocks = [
        ((440, 130), ["おい！", "待てよ"]),  # 1: trên phải
        ((250, 110), ["なんだ", "よ…"]),  # 2: trên giữa
        ((90, 150), ["遅いぞ"]),  # 3: trên trái
        ((380, 360), ["ごめん", "寝坊した"]),  # 4: dưới
    ]
    for center, columns in blocks:
        vertical_bubble(draw, "ja", center, columns, 26)
    return image, [columns for _, columns in blocks]


def ko_webtoon() -> tuple[Image.Image, list[list[str]]]:
    image, draw = page(420, 760)
    blocks = [
        ((150, 110), ["어디 가?"]),
        ((270, 330), ["학교에 가는", "중이야."]),
        ((160, 560), ["같이 가자!"]),
    ]
    for center, lines in blocks:
        horizontal_bubble(draw, "ko", center, lines, 26)
    return image, [lines for _, lines in blocks]


def zh_panels() -> tuple[Image.Image, list[list[str]]]:
    image, draw = page(620, 460)
    draw.line((310, 0, 310, 260), fill="black", width=4)  # vạch chia 2 khung
    blocks = [
        ((150, 120), ["你去哪儿？"]),
        ((460, 130), ["我去学校。"]),
        ((310, 350), ["一起走吧！"]),
    ]
    for center, lines in blocks:
        horizontal_bubble(draw, "zh", center, lines, 28)
    return image, [lines for _, lines in blocks]


SAMPLES = [("ja_page.png", "ja", ja_page), ("ko_webtoon.png", "ko", ko_webtoon), ("zh_panels.png", "zh", zh_panels)]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = []
    for name, lang, painter in SAMPLES:
        image, blocks = painter()
        image.save(OUT / name)
        manifest.append({"file": name, "lang": lang, "blocks": blocks})
    (OUT / "samples.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {len(manifest)} samples to {OUT}")


if __name__ == "__main__":
    main()
