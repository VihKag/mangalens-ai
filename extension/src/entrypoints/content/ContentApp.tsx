import { useStorageItem } from '@/hooks/useStorageItem';
import { translationStyleItem } from '@/storage/settings';
import { TRANSLATION_STYLE_INFO, isTranslationStyle } from '@/types/settings';

interface ContentAppProps {
  /** Gỡ UI khỏi trang (do index.tsx truyền vào). */
  onClose: () => void;
}

/**
 * UI của MangaLens trên trang web, nằm trong Shadow DOM.
 * Tạm thời chỉ là bảng trạng thái — Phase 2 sẽ thêm phát hiện ảnh,
 * Phase 3 thêm khoanh vùng.
 */
export function ContentApp({ onClose }: ContentAppProps) {
  // Content script cũng đọc được chrome.storage → dùng lại đúng hook của popup.
  const style = useStorageItem(translationStyleItem, isTranslationStyle);

  return (
    <div
      role="dialog"
      aria-label="MangaLens AI"
      className="fixed right-4 bottom-4 z-[2147483647] w-72 rounded-xl border border-slate-200 bg-white p-4 font-sans text-sm text-slate-800 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <div
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white"
        >
          ML
        </div>
        <p className="flex-1 font-semibold">MangaLens AI</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng MangaLens"
          className="flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          ✕
        </button>
      </div>

      <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-brand-700">Đã kích hoạt trên trang này ✓</p>

      <dl className="mt-3 flex justify-between text-xs">
        <dt className="text-slate-500">Phong cách dịch</dt>
        <dd className="font-medium">{TRANSLATION_STYLE_INFO[style.value].label}</dd>
      </dl>

      <p className="mt-2 text-xs text-slate-400">Phát hiện ảnh sẽ có ở Phase 2.</p>
    </div>
  );
}
