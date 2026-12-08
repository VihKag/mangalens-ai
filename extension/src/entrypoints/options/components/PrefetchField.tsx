import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import { PREFETCH_COUNT_OPTIONS } from '@/types/settings';

const ALL_SITES = { origins: ['<all_urls>'] };

interface PrefetchFieldProps {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}

/**
 * Dịch trước (2026-12-08): số ảnh kế tiếp + quyền tuỳ chọn đọc ảnh trên mọi trang.
 * Quyền chỉ xin được từ trang extension khi user bấm (permissions.request cần cử chỉ người dùng).
 */
export function PrefetchField({ value, onChange, disabled = false }: PrefetchFieldProps) {
  const [granted, setGranted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void browser.permissions.contains(ALL_SITES).then(setGranted, () => setGranted(false));
  }, []);

  async function toggleAccess() {
    setError(null);
    try {
      const next = granted === true ? !(await browser.permissions.remove(ALL_SITES)) : await browser.permissions.request(ALL_SITES);
      setGranted(next);
    } catch (err: unknown) {
      setError(`Không đổi được quyền: ${String(err)}`);
    }
  }

  return (
    <div className="space-y-3 text-sm">
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-medium text-slate-800">Dịch trước ảnh kế tiếp</span>
          <span className="block text-slate-500">
            Sau lần dịch đầu trên trang, tự dịch thêm vài ảnh phía dưới trong lúc bạn đọc. Mỗi ảnh tốn một lượt
            OCR + dịch (quota AI miễn phí).
          </span>
        </span>
        <select
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          className="rounded-md border border-slate-300 px-2 py-1"
        >
          {PREFETCH_COUNT_OPTIONS.map((count) => (
            <option key={count} value={count}>
              {count === 0 ? 'Tắt' : `${count} ảnh`}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
        <span>
          <span className="block font-medium text-slate-800">Đọc ảnh gốc trên mọi trang</span>
          <span className="block text-slate-500">
            Ảnh truyện thường nằm ở máy chủ ảnh riêng. Cho phép để MangaLens đọc thẳng file ảnh: dịch trọn trang
            (cả trang chưa cuộn tới), nét hơn, đọc lại cực nhanh nhờ cache. Không cho phép → vẫn dịch bằng chụp màn
            hình. MangaLens chỉ tải ảnh truyện bạn đang xem, không đọc nội dung trang khác.
          </span>
        </span>
        <button
          type="button"
          onClick={() => void toggleAccess()}
          disabled={granted === null}
          className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold ${
            granted === true ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-brand-600 text-white hover:bg-brand-700'
          }`}
        >
          {granted === true ? 'Đã cho phép · Thu hồi' : 'Cho phép'}
        </button>
      </div>
      {error !== null && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
