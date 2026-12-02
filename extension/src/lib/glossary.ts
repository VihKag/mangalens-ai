/**
 * Từ điển tên riêng / thuật ngữ do user tự nhập (Phase 5.3) — dạng văn bản, mỗi dòng một mục:
 *
 *     ナルト = Naruto            # nhân vật chính
 *     木ノ葉 = Làng Lá
 *     오빠 = anh
 *
 * Vì sao dạng chữ mà không làm bảng nhập từng ô? Dễ dán / sao lưu / chia sẻ, đủ cho MVP.
 */
import type { GlossaryEntry } from '@/messaging/protocol';

export interface GlossaryParseResult {
  entries: GlossaryEntry[];
  /** Số dòng (1-based) viết sai định dạng — để báo cho user. */
  invalidLines: number[];
}

export function parseGlossary(text: string): GlossaryParseResult {
  const entries: GlossaryEntry[] = [];
  const invalidLines: number[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const [body = '', ...noteParts] = raw.split('#');
    const line = body.trim();
    if (line === '') return; // dòng trống / chỉ có ghi chú
    const separator = line.indexOf('=');
    const source = separator === -1 ? '' : line.slice(0, separator).trim();
    const target = separator === -1 ? '' : line.slice(separator + 1).trim();
    if (source === '' || target === '') {
      invalidLines.push(index + 1);
      return;
    }
    const note = noteParts.join('#').trim();
    entries.push(note ? { source, target, note } : { source, target });
  });
  return { entries, invalidLines };
}

/**
 * Chỉ gửi cho AI những mục XUẤT HIỆN trong chữ cần dịch — từ điển có thể dài,
 * gửi hết sẽ tốn token và dễ vượt giới hạn free tier.
 */
export function relevantGlossary(entries: readonly GlossaryEntry[], texts: readonly string[]): GlossaryEntry[] {
  const joined = texts.join('\n');
  return entries.filter((entry) => joined.includes(entry.source));
}
