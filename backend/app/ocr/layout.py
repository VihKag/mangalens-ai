"""
Gom dòng OCR thành khối (bong bóng) + sắp theo THỨ TỰ ĐỌC (Phase 9.1) — hàm thuần, không phụ thuộc engine.

PaddleOCR trả dòng theo thứ tự riêng của nó: với trang manga chữ dọc, cột trái của một bong bóng
có thể đứng trước cột phải, các bong bóng lộn xộn. Ở đây:

 1. Bỏ dòng rác: không có chữ/số nào (chỉ ký hiệu) VÀ độ tin cậy thấp — thường là nét gạch của
    tranh bị đọc thành "\\\\\\". Giữ "……" / "！？" nếu model chắc chắn (bong bóng im lặng là chuyện thường).
 2. Gom khối: hai dòng cùng hướng (dọc/ngang) mà khung, khi nới thêm GAP_FACTOR × cỡ chữ, chạm nhau
    → cùng một bong bóng (union-find, nên chuỗi cột/dòng liền nhau đều vào một khối).
 3. Thứ tự trong khối: chữ dọc → cột PHẢI trước (kiểu Nhật); chữ ngang → trên xuống, trái sang phải.
 4. Thứ tự khối: chia hàng theo chiều dọc (khối chồng lên khối đầu hàng ≥ 30 % chiều cao),
    hàng trên trước; trong hàng: manga Nhật (ja) PHẢI → TRÁI, manhwa/manhua/truyện Anh (ko, zh, en) TRÁI → PHẢI.
"""

from dataclasses import dataclass

from app.ocr.types import Lang, OcrLine

Box = tuple[int, int, int, int]

GAP_FACTOR = 0.8
VERTICAL_ASPECT = 1.5  # cao/rộng ≥ 1.5 → cột chữ dọc; rộng/cao ≥ 1.5 → dòng ngang; giữa = chưa rõ
JUNK_MAX_SCORE = 0.8
ROW_OVERLAP = 0.3
RIGHT_TO_LEFT: dict[Lang, bool] = {"ja": True, "ko": False, "zh": False, "en": False}


@dataclass(frozen=True)
class OcrBlock:
    box: Box
    # Chỉ số dòng (trong danh sách dòng ĐÃ SẮP XẾP) thuộc khối, theo thứ tự đọc.
    lines: list[int]
    vertical: bool


def _orientation(box: Box) -> str:
    width, height = box[2] - box[0], box[3] - box[1]
    if height >= VERTICAL_ASPECT * width:
        return "v"
    if width >= VERTICAL_ASPECT * height:
        return "h"
    return "?"  # 1–2 ký tự: vuông vức, hợp với cả hai hướng


def _char_size(box: Box, orientation: str) -> int:
    width, height = box[2] - box[0], box[3] - box[1]
    if orientation == "v":
        return width
    if orientation == "h":
        return height
    return min(width, height)


def is_junk(line: OcrLine) -> bool:
    return line.score < JUNK_MAX_SCORE and not any(ch.isalnum() for ch in line.text)


def _touch(a: Box, b: Box, gap: float) -> bool:
    return a[0] - gap <= b[2] and b[0] - gap <= a[2] and a[1] - gap <= b[3] and b[1] - gap <= a[3]


def _union(boxes: list[Box]) -> Box:
    return min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)


def _group(lines: list[OcrLine]) -> list[list[int]]:
    parent = list(range(len(lines)))

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    kinds = [_orientation(line.box) for line in lines]
    for i in range(len(lines)):
        for j in range(i + 1, len(lines)):
            if "?" not in (kinds[i], kinds[j]) and kinds[i] != kinds[j]:
                continue
            gap = GAP_FACTOR * min(_char_size(lines[i].box, kinds[i]), _char_size(lines[j].box, kinds[j]))
            if _touch(lines[i].box, lines[j].box, gap):
                parent[find(i)] = find(j)

    groups: dict[int, list[int]] = {}
    for i in range(len(lines)):
        groups.setdefault(find(i), []).append(i)
    return list(groups.values())


def _order_within(lines: list[OcrLine], members: list[int]) -> tuple[list[int], bool]:
    kinds = [_orientation(lines[i].box) for i in members]
    vertical = kinds.count("v") > kinds.count("h")
    if vertical:
        # Cột phải trước; cùng cột (hiếm: một cột bị cắt đôi) → trên trước.
        ordered = sorted(members, key=lambda i: (-(lines[i].box[0] + lines[i].box[2]), lines[i].box[1]))
    else:
        ordered = sorted(members, key=lambda i: ((lines[i].box[1] + lines[i].box[3]) / 2, lines[i].box[0]))
    return ordered, vertical


def _order_blocks(blocks: list[tuple[Box, list[int], bool]], right_to_left: bool) -> list[tuple[Box, list[int], bool]]:
    rows: list[tuple[Box, list[tuple[Box, list[int], bool]]]] = []
    for block in sorted(blocks, key=lambda b: b[0][1]):
        box = block[0]
        for row_box, members in rows:
            overlap = min(box[3], row_box[3]) - max(box[1], row_box[1])
            if overlap >= ROW_OVERLAP * min(box[3] - box[1], row_box[3] - row_box[1]):
                members.append(block)
                break
        else:
            rows.append((box, [block]))
    ordered: list[tuple[Box, list[int], bool]] = []
    for _, members in rows:
        ordered.extend(sorted(members, key=lambda b: -b[0][2] if right_to_left else b[0][0]))
    return ordered


def arrange(lines: list[OcrLine], lang: Lang) -> tuple[list[OcrLine], list[OcrBlock]]:
    """Bỏ dòng rác, gom khối, sắp thứ tự đọc. Trả về (dòng đã sắp, khối trỏ vào dòng đã sắp)."""
    kept = [line for line in lines if not is_junk(line)]
    raw_blocks = []
    for members in _group(kept):
        ordered, vertical = _order_within(kept, members)
        raw_blocks.append((_union([kept[i].box for i in ordered]), ordered, vertical))

    out_lines: list[OcrLine] = []
    out_blocks: list[OcrBlock] = []
    for box, members, vertical in _order_blocks(raw_blocks, RIGHT_TO_LEFT[lang]):
        start = len(out_lines)
        out_lines.extend(kept[i] for i in members)
        out_blocks.append(OcrBlock(box=box, lines=list(range(start, len(out_lines))), vertical=vertical))
    return out_lines, out_blocks


def blocks_text(lines: list[OcrLine], blocks: list[OcrBlock]) -> str:
    """Chữ cả vùng: dòng trong khối cách nhau "\\n", các khối cách nhau một dòng trống."""
    return "\n\n".join("\n".join(lines[i].text for i in block.lines) for block in blocks)
