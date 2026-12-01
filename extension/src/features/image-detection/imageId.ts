/**
 * Gán id ổn định cho từng <img> mà KHÔNG sửa DOM của trang.
 *
 * WeakMap: key là chính element. Khi trang xoá element khỏi DOM và không còn
 * ai tham chiếu, trình duyệt thu hồi bộ nhớ và entry tự biến mất — không rò rỉ.
 * (Nếu dùng Map thường, element đã xoá vẫn bị giữ lại mãi.)
 */
const ids = new WeakMap<HTMLImageElement, string>();
let counter = 0;

export function getImageId(img: HTMLImageElement): string {
  let id = ids.get(img);
  if (id === undefined) {
    counter += 1;
    id = `img-${counter}`;
    ids.set(img, id);
  }
  return id;
}
