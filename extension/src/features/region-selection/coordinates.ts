/**
 * HỆ TOẠ ĐỘ của một vùng (Phase 3.3).
 *
 * Một vùng đi qua 4 hệ toạ độ:
 *
 *  1. Tương đối (0–1)   — cách LƯU vùng (stores/regions.ts), so với khung phần tử <img>.
 *  2. CSS px            — vị trí trên màn hình (getBoundingClientRect), để VẼ khung.
 *  3. Device px         — pixel thật của màn hình = CSS px × devicePixelRatio.
 *                         Ảnh chụp captureVisibleTab dùng hệ này (Phase 3.4).
 *  4. Natural px        — pixel của FILE ảnh (naturalWidth × naturalHeight),
 *                         cần khi lấy ảnh gốc độ phân giải cao (Phase 7).
 *
 * devicePixelRatio đã GỒM browser zoom: màn hình 100% + zoom 125% → dpr = 1.25;
 * màn hình laptop 150% + zoom 100% → dpr = 1.5. Vì vậy chỉ cần nhân dpr là đủ.
 *
 * Phần lớn file này là hàm THUẦN (chỉ tính toán) → có unit test (coordinates.test.ts).
 * Riêng readImageLayout() đọc DOM.
 */

/** Hình chữ nhật theo x/y/rộng/cao. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Mọi thông tin cần để biết pixel ảnh thực sự được vẽ ở đâu trong phần tử <img>. */
export interface ImageLayout {
  /** Khung phần tử (border box) trên màn hình, CSS px. */
  element: Rect;
  border: Edges;
  padding: Edges;
  /** Kích thước gốc (naturalWidth/Height). */
  natural: Size;
  /** Giá trị CSS object-fit: fill | contain | cover | none | scale-down. */
  objectFit: string;
  /** Giá trị CSS object-position đã tính, vd. "50% 50%" hoặc "10px 0px". */
  objectPosition: string;
}

// ---------------------------------------------------------------------------
// 1 → 2: tương đối → CSS px
// ---------------------------------------------------------------------------

export function relativeToCss(region: Rect, element: Rect): Rect {
  return {
    x: element.x + region.x * element.width,
    y: element.y + region.y * element.height,
    width: region.width * element.width,
    height: region.height * element.height,
  };
}

// ---------------------------------------------------------------------------
// 2 → 3: CSS px → device px (để cắt ảnh chụp màn hình)
// ---------------------------------------------------------------------------

/**
 * Nhân với tỉ lệ rồi làm tròn RA NGOÀI (floor cạnh trái/trên, ceil cạnh phải/dưới)
 * → không bao giờ cắt mất nửa pixel chữ ở mép vùng.
 * `bounds` (kích thước ảnh chụp) dùng để kẹp, tránh toạ độ âm hoặc vượt ảnh.
 */
export function cssToDevice(rect: Rect, scale: number, bounds?: Size): Rect {
  let left = Math.floor(rect.x * scale);
  let top = Math.floor(rect.y * scale);
  let right = Math.ceil((rect.x + rect.width) * scale);
  let bottom = Math.ceil((rect.y + rect.height) * scale);

  if (bounds !== undefined) {
    left = Math.max(0, left);
    top = Math.max(0, top);
    right = Math.min(bounds.width, right);
    bottom = Math.min(bounds.height, bottom);
  }
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

// ---------------------------------------------------------------------------
// Ảnh thực sự nằm ở đâu bên trong phần tử <img>? (object-fit / object-position)
// ---------------------------------------------------------------------------

/**
 * Đọc MỘT thành phần của object-position ("50%", "10px") → offset px.
 * `free` = khoảng trống còn lại (khung − ảnh), có thể âm khi ảnh lớn hơn khung (cover).
 * Giá trị không đọc được (vd. calc()) → coi như 50% (giữa).
 */
function parsePosition(token: string | undefined, free: number): number {
  if (token === undefined) return free / 2;
  const value = Number.parseFloat(token);
  if (Number.isNaN(value)) return free / 2;
  if (token.endsWith('%')) return (free * value) / 100;
  if (token.endsWith('px')) return value;
  return free / 2;
}

/**
 * Trả về khung (CSS px) nơi CÁC PIXEL CỦA ẢNH thực sự được vẽ.
 *
 *   fill (mặc định) → ảnh bị kéo giãn cho vừa khít content box
 *   contain         → thu/phóng giữ tỉ lệ cho LỌT HẾT vào khung (có viền trống)
 *   cover           → thu/phóng giữ tỉ lệ cho PHỦ KÍN khung (bị cắt bớt)
 *   none            → giữ kích thước gốc
 *   scale-down      → nhỏ hơn giữa "none" và "contain"
 *
 * Khung có thể lớn hơn phần tử (cover/none) — phần thừa bị trình duyệt cắt đi.
 */
export function getRenderedImageBox(layout: ImageLayout): Rect {
  const { element, border, padding, natural } = layout;
  const content: Rect = {
    x: element.x + border.left + padding.left,
    y: element.y + border.top + padding.top,
    width: element.width - border.left - border.right - padding.left - padding.right,
    height: element.height - border.top - border.bottom - padding.top - padding.bottom,
  };
  if (natural.width <= 0 || natural.height <= 0 || content.width <= 0 || content.height <= 0) {
    return content;
  }

  const containScale = Math.min(content.width / natural.width, content.height / natural.height);
  let width: number;
  let height: number;
  switch (layout.objectFit) {
    case 'contain':
      width = natural.width * containScale;
      height = natural.height * containScale;
      break;
    case 'cover': {
      const scale = Math.max(content.width / natural.width, content.height / natural.height);
      width = natural.width * scale;
      height = natural.height * scale;
      break;
    }
    case 'none':
      width = natural.width;
      height = natural.height;
      break;
    case 'scale-down': {
      const scale = Math.min(1, containScale);
      width = natural.width * scale;
      height = natural.height * scale;
      break;
    }
    default: // 'fill'
      return content;
  }

  const [posX, posY] = layout.objectPosition.trim().split(/\s+/);
  return {
    x: content.x + parsePosition(posX, content.width - width),
    y: content.y + parsePosition(posY, content.height - height),
    width,
    height,
  };
}

// ---------------------------------------------------------------------------
// 2 → 4: CSS px → natural px (pixel của file ảnh)
// ---------------------------------------------------------------------------

/**
 * Đổi vùng CSS px → pixel của file ảnh. Phần vùng nằm ngoài ảnh (viền trống của
 * contain, padding…) bị cắt bỏ. Làm tròn ra ngoài như cssToDevice.
 */
export function cssToNatural(rect: Rect, imageBox: Rect, natural: Size): Rect {
  const scaleX = natural.width / imageBox.width;
  const scaleY = natural.height / imageBox.height;
  const left = Math.max(0, Math.floor((rect.x - imageBox.x) * scaleX));
  const top = Math.max(0, Math.floor((rect.y - imageBox.y) * scaleY));
  const right = Math.min(natural.width, Math.ceil((rect.x + rect.width - imageBox.x) * scaleX));
  const bottom = Math.min(natural.height, Math.ceil((rect.y + rect.height - imageBox.y) * scaleY));
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

// ---------------------------------------------------------------------------
// Đọc DOM (không thuần)
// ---------------------------------------------------------------------------

function readEdges(style: CSSStyleDeclaration, prefix: 'border' | 'padding'): Edges {
  const read = (side: string): number =>
    Number.parseFloat(style.getPropertyValue(prefix === 'border' ? `border-${side}-width` : `padding-${side}`)) || 0;
  return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') };
}

export function readImageLayout(img: HTMLImageElement): ImageLayout {
  const rect = img.getBoundingClientRect();
  const style = getComputedStyle(img);
  return {
    element: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
    border: readEdges(style, 'border'),
    padding: readEdges(style, 'padding'),
    natural: { width: img.naturalWidth, height: img.naturalHeight },
    objectFit: style.objectFit,
    objectPosition: style.objectPosition,
  };
}

/** Toạ độ của một vùng trong cả 3 hệ, tính tại thời điểm gọi. */
export interface RegionCoordinates {
  css: Rect;
  device: Rect;
  natural: Rect;
  /** Tỉ lệ CSS px → device px đã dùng (thường = devicePixelRatio). */
  deviceScale: number;
}

export function mapRegion(region: Rect, img: HTMLImageElement, deviceScale = window.devicePixelRatio): RegionCoordinates {
  const layout = readImageLayout(img);
  const css = relativeToCss(region, layout.element);
  return {
    css,
    device: cssToDevice(css, deviceScale),
    natural: cssToNatural(css, getRenderedImageBox(layout), layout.natural),
    deviceScale,
  };
}
