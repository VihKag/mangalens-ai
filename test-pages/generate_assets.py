"""
Sinh ảnh test (SVG) cho MangaLens AI — nội dung tự vẽ, không dùng truyện có bản quyền.

Chạy:  python test-pages/generate_assets.py
Kết quả: test-pages/assets/*.svg
"""
from pathlib import Path

OUT = Path(__file__).parent / "assets"
FONT = "'Yu Gothic','Meiryo','Malgun Gothic','Microsoft YaHei','Noto Sans CJK JP',sans-serif"


def bubble(cx, cy, rx, ry, lines, vertical=False, size=34):
    """Bong bóng thoại hình elip + chữ (ngang hoặc dọc)."""
    parts = [f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#fff" stroke="#111" stroke-width="4"/>']
    if vertical:
        # Chữ dọc kiểu manga: cột đọc từ phải sang trái.
        n = len(lines)
        for i, line in enumerate(lines):
            x = cx + (n - 1) * size * 0.6 - i * size * 1.2
            parts.append(
                f'<text x="{x:.0f}" y="{cy - ry + 30}" font-size="{size}" font-family="{FONT}" '
                f'writing-mode="vertical-rl" text-anchor="start" fill="#111">{line}</text>'
            )
    else:
        n = len(lines)
        for i, line in enumerate(lines):
            y = cy + (i - (n - 1) / 2) * size * 1.3 + size * 0.35
            parts.append(
                f'<text x="{cx}" y="{y:.0f}" font-size="{size}" font-family="{FONT}" '
                f'text-anchor="middle" fill="#111">{line}</text>'
            )
    return "\n  ".join(parts)


def panel(x, y, w, h, shade):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{shade}" stroke="#111" stroke-width="6"/>'


def page(title, bubbles, w=800, h=1200):
    body = [
        f'<rect width="{w}" height="{h}" fill="#fafafa"/>',
        panel(30, 30, 740, 520, "#e8eef5"),
        panel(30, 580, 360, 590, "#f3ece4"),
        panel(410, 580, 360, 590, "#e9f2e6"),
        f'<text x="{w - 40}" y="{h - 12}" font-size="18" font-family="sans-serif" text-anchor="end" fill="#888">{title}</text>',
        *bubbles,
    ]
    inner = "\n  ".join(body)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n  {inner}\n</svg>\n'


PAGES = {
    "page-ja.svg": page(
        "MangaLens test page JA",
        [
            bubble(600, 230, 120, 170, ["おはよう！", "元気？"], vertical=True),
            bubble(200, 820, 130, 190, ["遅刻するぞ！"], vertical=True),
            bubble(590, 760, 150, 100, ["待って〜"]),
        ],
    ),
    "page-ko.svg": page(
        "MangaLens test page KO",
        [
            bubble(300, 220, 220, 110, ["안녕하세요!", "오랜만이에요."]),
            bubble(210, 860, 160, 110, ["오늘 날씨", "좋네요."]),
            bubble(590, 900, 160, 90, ["같이 가요!"]),
        ],
    ),
    "page-zh.svg": page(
        "MangaLens test page ZH",
        [
            bubble(420, 250, 230, 110, ["你好！", "好久不见。"]),
            bubble(210, 850, 150, 100, ["我们走吧。"]),
            bubble(590, 930, 150, 100, ["等一下！"]),
        ],
    ),
    # Ảnh nhỏ (300×450) — trang test sẽ phóng to khi hiển thị → scale < 1.
    "page-small.svg": page(
        "small",
        [bubble(150, 110, 110, 60, ["小さい"], size=26)],
        w=300,
        h=450,
    ).replace('width="740"', 'width="240"').replace('height="520"', 'height="160"'),
    "icon.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" rx="6" fill="#7c3aed"/></svg>\n',
    "avatar.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><circle cx="48" cy="48" r="46" fill="#f59e0b"/></svg>\n',
}


def webtoon_strip(index, tint, bubbles, w=720, h=1600):
    """Một dải webtoon dọc (cuộn liên tục, không chia khung như manga)."""
    body = [
        f'<rect width="{w}" height="{h}" fill="{tint}"/>',
        f'<rect x="60" y="120" width="{w - 120}" height="560" rx="8" fill="#ffffff" stroke="#334155" stroke-width="4"/>',
        f'<rect x="60" y="900" width="{w - 120}" height="560" rx="8" fill="#ffffff" stroke="#334155" stroke-width="4"/>',
        f'<text x="{w - 24}" y="{h - 16}" font-size="22" font-family="sans-serif" text-anchor="end" fill="#64748b">strip {index}</text>',
        *bubbles,
    ]
    inner = "\n  ".join(body)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n  {inner}\n</svg>\n'


# 4 dải webtoon tiếng Hàn — trang webtoon-long.html dùng lặp lại (kèm ?n=… để mỗi ảnh là URL riêng).
PAGES.update(
    {
        "webtoon-1.svg": webtoon_strip(1, "#fde68a", [bubble(360, 400, 220, 100, ["여기가 어디야?"]), bubble(360, 1180, 200, 90, ["몰라…"])]),
        "webtoon-2.svg": webtoon_strip(2, "#bfdbfe", [bubble(300, 380, 200, 110, ["빨리 와!", "늦었어!"]), bubble(420, 1200, 200, 90, ["잠깐만!"])]),
        "webtoon-3.svg": webtoon_strip(3, "#bbf7d0", [bubble(380, 420, 230, 100, ["배고파…"]), bubble(330, 1160, 220, 100, ["밥 먹으러 가자."])]),
        "webtoon-4.svg": webtoon_strip(4, "#fbcfe8", [bubble(360, 400, 220, 100, ["고마워!"]), bubble(360, 1180, 220, 100, ["다음에 또 보자."])]),
    }
)


def main():
    OUT.mkdir(exist_ok=True)
    for name, svg in PAGES.items():
        (OUT / name).write_text(svg, encoding="utf-8")
        print("wrote", OUT / name)


if __name__ == "__main__":
    main()
