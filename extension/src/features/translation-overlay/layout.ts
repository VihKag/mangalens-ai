/**
 * Bố cục bản dịch vẽ đè lên ảnh (Phase 7) — hàm THUẦN, có unit test.
 *
 *  - textAreaInRegion: từ khung các dòng OCR (pixel ảnh chụp) → vùng chứa chữ, tỉ lệ 0–1 trong vùng.
 *    Che đúng chỗ có chữ gốc thay vì che cả vùng user khoanh (thường rộng hơn bong bóng).
 *  - widenBox: chữ gốc dọc + hẹp, tiếng Việt dài → nới khung ra hai bên.
 *  - wrapText / fitText: ngắt dòng + chọn cỡ chữ LỚN NHẤT vừa khung (tìm nhị phân).
 *    `measure` được truyền vào (canvas.measureText ngoài đời, hàm giả trong test).
 */

export interface RelativeBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Đo độ rộng (px) của một đoạn chữ ở cỡ chữ cho trước. */
export type MeasureText = (text: string, fontSize: number) => number;

export interface FitOptions {
  minFontSize: number;
  maxFontSize: number;
  /** Chiều cao dòng = fontSize × lineHeight. */
  lineHeight: number;
}

export const DEFAULT_FIT: FitOptions = { minFontSize: 9, maxFontSize: 32, lineHeight: 1.2 };

export interface FittedText {
  fontSize: number;
  lines: string[];
  /** true nếu cả cỡ nhỏ nhất vẫn tràn khung (vẫn trả về cỡ nhỏ nhất). */
  overflow: boolean;
}

/**
 * Hộp bao các dòng OCR → toạ độ tương đối trong vùng, nới thêm `padding` (tỉ lệ cạnh hộp)
 * và kẹp trong 0–1. Không có dòng nào → null (dùng cả vùng).
 */
export function textAreaInRegion(
  boxes: readonly (readonly [number, number, number, number])[],
  imageSize: { width: number; height: number },
  padding = 0.15,
): RelativeBox | null {
  if (boxes.length === 0 || imageSize.width <= 0 || imageSize.height <= 0) return null;
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const [bx1, by1, bx2, by2] of boxes) {
    x1 = Math.min(x1, bx1, bx2);
    y1 = Math.min(y1, by1, by2);
    x2 = Math.max(x2, bx1, bx2);
    y2 = Math.max(y2, by1, by2);
  }
  const padX = (x2 - x1) * padding;
  const padY = (y2 - y1) * padding;
  const left = clamp01((x1 - padX) / imageSize.width);
  const top = clamp01((y1 - padY) / imageSize.height);
  const right = clamp01((x2 + padX) / imageSize.width);
  const bottom = clamp01((y2 + padY) / imageSize.height);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Khung quá hẹp (rộng/cao thật < `minAspect`) → nới chiều ngang quanh tâm, kẹp trong vùng.
 * `regionAspect` = rộng/cao thật của vùng (vì box tính theo tỉ lệ 0–1 của từng cạnh).
 */
export function widenBox(box: RelativeBox, regionAspect: number, minAspect = 0.8): RelativeBox {
  const aspect = (box.width * regionAspect) / box.height;
  if (aspect >= minAspect) return box;
  const width = Math.min(1, (minAspect * box.height) / regionAspect);
  const center = box.x + box.width / 2;
  const x = Math.min(1 - width, Math.max(0, center - width / 2));
  return { ...box, x, width };
}

/**
 * Khung bong bóng (2026-12-03, từ /inpaint) của một đoạn chữ → toạ độ tương đối 0–1.
 * Chỉ dùng khi các dòng của đoạn nằm trong ĐÚNG MỘT bong bóng (nhiều bong bóng / không có → null).
 */
export function bubbleArea(
  lineIndices: readonly number[],
  bubbles: readonly (readonly [number, number, number, number] | null)[],
  imageSize: { width: number; height: number },
): RelativeBox | null {
  if (imageSize.width <= 0 || imageSize.height <= 0) return null;
  let found: readonly [number, number, number, number] | null = null;
  for (const index of lineIndices) {
    const bubble = bubbles[index];
    if (bubble === undefined || bubble === null) continue;
    if (found !== null && found.some((value, i) => value !== bubble[i])) return null;
    found = bubble;
  }
  if (found === null) return null;
  const [x1, y1, x2, y2] = found;
  const left = clamp01(Math.min(x1, x2) / imageSize.width);
  const top = clamp01(Math.min(y1, y2) / imageSize.height);
  const right = clamp01(Math.max(x1, x2) / imageSize.width);
  const bottom = clamp01(Math.max(y1, y2) / imageSize.height);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Ngắt dòng theo từ; một từ dài hơn cả dòng thì cắt theo ký tự. Giữ xuống dòng có sẵn. */
export function wrapText(text: string, maxWidth: number, fontSize: number, measure: MeasureText): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter((word) => word !== '');
    let current = '';
    for (const word of words) {
      const candidate = current === '' ? word : `${current} ${word}`;
      if (measure(candidate, fontSize) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current !== '') lines.push(current);
      // Từ quá dài → cắt nhỏ theo ký tự.
      let piece = '';
      for (const char of word) {
        if (piece !== '' && measure(piece + char, fontSize) > maxWidth) {
          lines.push(piece);
          piece = char;
        } else {
          piece += char;
        }
      }
      current = piece;
    }
    if (current !== '') lines.push(current);
  }
  return lines;
}

/**
 * Cỡ chữ nguyên lớn nhất trong [min, max] mà chữ (đã ngắt dòng) vừa khung width × height.
 * Ưu tiên cỡ giữ nguyên từng từ (bong bóng hẹp: "Muộn" không bị bẻ thành "M/u/ộ/n");
 * chỉ cắt từ theo ký tự khi không cỡ nào giữ được.
 */
export function fitText(
  text: string,
  width: number,
  height: number,
  measure: MeasureText,
  options: FitOptions = DEFAULT_FIT,
): FittedText {
  const words = text.split(/\s+/).filter((word) => word !== '');
  const best = largestFit(text, width, height, measure, options, words) ?? largestFit(text, width, height, measure, options, []);
  if (best !== null) return best;
  const smallest = options.minFontSize;
  return { fontSize: smallest, lines: wrapText(text, width, smallest, measure), overflow: true };
}

/** Tìm nhị phân cỡ lớn nhất vừa khung; `wholeWords` không rỗng → mọi từ trong đó phải nằm gọn một dòng. */
function largestFit(
  text: string,
  width: number,
  height: number,
  measure: MeasureText,
  options: FitOptions,
  wholeWords: readonly string[],
): FittedText | null {
  let low = options.minFontSize;
  let high = Math.min(options.maxFontSize, Math.floor(height / options.lineHeight));
  let best: FittedText | null = null;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const lines = wrapText(text, width, mid, measure);
    const fitsWidth = lines.every((line) => measure(line, mid) <= width);
    const fitsHeight = lines.length * mid * options.lineHeight <= height;
    const keepsWords = wholeWords.every((word) => measure(word, mid) <= width);
    if (fitsWidth && fitsHeight && keepsWords) {
      best = { fontSize: mid, lines, overflow: false };
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export interface TextColors {
  /** Màu chữ. */
  color: string;
  /** Màu viền mờ quanh chữ (text-shadow) — cùng tông nền để chữ nổi trên vết vá. */
  halo: string;
}

/**
 * Màu chữ dịch đặt lên ảnh đã xoá chữ (Phase 8): nền sáng → chữ đen viền trắng; nền tối → chữ trắng viền đen.
 * Độ sáng theo công thức relative luminance (sRGB, WCAG); ngưỡng 0.4 ≈ xám 170.
 */
export function textColorsFor(background: readonly [number, number, number]): TextColors {
  const toLinear = (channel: number) => {
    const c = Math.min(255, Math.max(0, channel)) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = background;
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance >= 0.4 ? { color: '#000000', halo: '#ffffff' } : { color: '#ffffff', halo: '#000000' };
}
