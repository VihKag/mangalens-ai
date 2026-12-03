/**
 * Vùng nhiều bong bóng (Phase 9.2) — hàm THUẦN, có unit test.
 *
 * Quy ước (khớp backend D39): chữ của một vùng = các KHỐI (bong bóng) cách nhau một dòng trống.
 * Áp dụng cho cả chữ gốc (OCR `text`) lẫn bản dịch → không cần đổi cấu trúc store:
 *   - Dịch: mỗi đoạn chữ gốc gửi thành một mục riêng `vùng#i` (AI không thể gộp/tách nhầm bong bóng),
 *     rồi nối bản dịch các đoạn lại bằng dòng trống.
 *   - Vẽ: số đoạn bản dịch = số khối OCR → mỗi đoạn đặt vào khung bong bóng của nó;
 *     lệch (user sửa tay gộp/tách đoạn) → vẽ cả vùng như Phase 7.
 */
import type { OcrResult } from '@/messaging/protocol';

const PARAGRAPH_BREAK = /\n[ \t]*\n/;
const PART_SEPARATOR = '#';

/** "a\nb\n\n c \n\n\n" → ["a\nb", "c"] (bỏ đoạn rỗng, cắt khoảng trắng hai đầu). */
export function splitParagraphs(text: string): string[] {
  return text
    .split(PARAGRAPH_BREAK)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

export function joinParagraphs(parts: readonly string[]): string {
  return parts.join('\n\n');
}

export interface SourceItem {
  id: string;
  text: string;
}

/** Vùng có nhiều đoạn → nhiều mục `id#0`, `id#1`…; một đoạn → giữ nguyên mục. */
export function expandItems(items: readonly SourceItem[]): SourceItem[] {
  return items.flatMap((item) => {
    const parts = splitParagraphs(item.text);
    if (parts.length <= 1) return [item];
    return parts.map((text, index) => ({ id: `${item.id}${PART_SEPARATOR}${index}`, text }));
  });
}

export interface TranslatedPart {
  id: string;
  translation: string;
  fromCache: boolean;
}

/** Gộp kết quả các mục `id#i` về lại từng vùng (theo thứ tự i). `fromCache` = mọi phần đều từ cache. */
export function collapseResults(
  regionIds: readonly string[],
  parts: readonly TranslatedPart[],
): Map<string, { translation: string; fromCache: boolean }> {
  const byRegion = new Map<string, { index: number; part: TranslatedPart }[]>();
  for (const part of parts) {
    const cut = part.id.lastIndexOf(PART_SEPARATOR);
    const regionId = cut >= 0 && regionIds.includes(part.id.slice(0, cut)) ? part.id.slice(0, cut) : part.id;
    const index = regionId === part.id ? 0 : Number(part.id.slice(cut + 1));
    const list = byRegion.get(regionId) ?? [];
    list.push({ index, part });
    byRegion.set(regionId, list);
  }
  const out = new Map<string, { translation: string; fromCache: boolean }>();
  for (const regionId of regionIds) {
    const list = byRegion.get(regionId);
    if (list === undefined) continue;
    list.sort((a, b) => a.index - b.index);
    out.set(regionId, {
      translation: joinParagraphs(list.map(({ part }) => part.translation.trim()).filter((t) => t !== '')),
      fromCache: list.every(({ part }) => part.fromCache),
    });
  }
  return out;
}

export interface BlockText {
  text: string;
  /** Khung các dòng OCR của bong bóng này (pixel ảnh chụp). */
  boxes: [number, number, number, number][];
  /** Chỉ số các dòng đó trong `OcrResult.lines` (tra khung bong bóng của /inpaint). */
  lines: number[];
}

/**
 * Bản dịch theo từng bong bóng để vẽ; null nếu không ghép được (backend cũ không có `blocks`,
 * chỉ 1 khối, hoặc số đoạn bản dịch ≠ số khối).
 */
export function blockTexts(translation: string, ocr: OcrResult): BlockText[] | null {
  const blocks = ocr.blocks;
  if (blocks === undefined || blocks.length <= 1) return null;
  const parts = splitParagraphs(translation);
  if (parts.length !== blocks.length) return null;
  const result: BlockText[] = [];
  for (const [index, block] of blocks.entries()) {
    const boxes = block.lines.map((line) => ocr.lines[line]?.box).filter((box) => box !== undefined);
    if (boxes.length === 0) return null;
    result.push({ text: parts[index] ?? '', boxes, lines: block.lines });
  }
  return result;
}
