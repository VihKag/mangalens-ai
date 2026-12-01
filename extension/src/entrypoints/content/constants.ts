/** Tên custom element chứa toàn bộ UI của MangaLens trên trang (bắt buộc có dấu "-"). */
export const CONTENT_UI_TAG = 'mangalens-ui';

/** Phần tử này có phải host của UI MangaLens không. */
export function isOwnUi(element: Element): boolean {
  return element.localName === CONTENT_UI_TAG;
}
