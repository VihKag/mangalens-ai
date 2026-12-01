/**
 * Sổ đăng ký ảnh: gán id ổn định cho từng <img> và tra ngược id → element,
 * mà KHÔNG sửa DOM của trang.
 *
 * - element → id: WeakMap. Key là chính element; khi trang xoá element và không
 *   còn ai tham chiếu, trình duyệt thu hồi bộ nhớ và entry tự biến mất.
 * - id → element: Map<string, WeakRef>. WeakRef cho phép "trỏ tới" element mà
 *   không giữ nó sống; deref() trả về undefined nếu element đã bị thu hồi.
 *   Cần cho Phase 2.4+ (tô viền / chọn ảnh theo id).
 */
const idByElement = new WeakMap<HTMLImageElement, string>();
const elementById = new Map<string, WeakRef<HTMLImageElement>>();
let counter = 0;

export function getImageId(img: HTMLImageElement): string {
  let id = idByElement.get(img);
  if (id === undefined) {
    counter += 1;
    id = `img-${counter}`;
    idByElement.set(img, id);
    elementById.set(id, new WeakRef(img));
  }
  return id;
}

/** Tra element từ id. undefined nếu element đã bị trang xoá và thu hồi bộ nhớ. */
export function getImageElement(id: string): HTMLImageElement | undefined {
  const element = elementById.get(id)?.deref();
  if (element === undefined) elementById.delete(id); // dọn entry chết
  return element;
}
