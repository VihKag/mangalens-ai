import { useEffect, useId, useState } from 'react';

import { DEFAULT_BACKEND_URL, parseBackendUrl } from '@/lib/backendUrl';

interface BackendUrlFieldProps {
  /** Giá trị đã lưu trong storage. */
  value: string;
  onSave: (next: string) => Promise<void>;
  disabled?: boolean;
}

/**
 * Ô nhập URL backend.
 * Khác dropdown (lưu ngay khi chọn), ô text có "bản nháp" (draft) riêng:
 * gõ dở dang thì chưa lưu, chỉ lưu khi bấm "Lưu" và URL hợp lệ.
 */
export function BackendUrlField({ value, onSave, disabled = false }: BackendUrlFieldProps) {
  const inputId = useId();
  const messageId = useId();
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // Giá trị trong storage đổi (lần load đầu, reset, tab khác sửa) → cập nhật ô nhập.
  useEffect(() => {
    setDraft(value);
    setError(null);
  }, [value]);

  const isDirty = draft.trim() !== value;

  async function handleSave() {
    const result = parseBackendUrl(draft);
    if (!result.ok) {
      setError(result.error);
      setSavedAt(null);
      return;
    }
    setError(null);
    setDraft(result.url); // hiện dạng đã chuẩn hoá, vd. bỏ "/" ở cuối
    await onSave(result.url);
    setSavedAt(Date.now());
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault(); // không reload trang khi nhấn Enter
        void handleSave();
      }}
    >
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
        URL backend
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          type="text"
          inputMode="url"
          spellCheck={false}
          value={draft}
          disabled={disabled}
          placeholder={DEFAULT_BACKEND_URL}
          aria-invalid={error !== null}
          aria-describedby={messageId}
          onChange={(event) => {
            setDraft(event.target.value);
            setSavedAt(null);
          }}
          className={`min-w-0 flex-1 rounded-lg border bg-white px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 ${
            error
              ? 'border-red-400 focus:ring-red-100'
              : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
          }`}
        />
        <button
          type="submit"
          disabled={disabled || !isDirty}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lưu
        </button>
      </div>
      <p id={messageId} className="min-h-5 text-xs" role={error ? 'alert' : undefined}>
        {error ? (
          <span className="text-red-600">{error}</span>
        ) : savedAt !== null ? (
          <span className="text-emerald-600">Đã lưu ✓</span>
        ) : (
          <span className="text-slate-500">
            Mặc định: {DEFAULT_BACKEND_URL} (backend trên máy). Trên cloud: https://&lt;tài-khoản&gt;-mangalens.hf.space
          </span>
        )}
      </p>
    </form>
  );
}
