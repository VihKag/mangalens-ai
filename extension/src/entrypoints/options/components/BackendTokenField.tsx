import { useEffect, useId, useState } from 'react';

interface BackendTokenFieldProps {
  /** Token đã lưu (rỗng = chưa có). */
  value: string;
  onSave: (next: string) => Promise<void>;
  /** URL backend đang lưu là Hugging Face Space → token bắt buộc. */
  required: boolean;
  disabled?: boolean;
}

/**
 * Token của backend trên cloud (D49): extension gửi kèm header X-MangaLens-Token, backend so với
 * secret MANGALENS_ACCESS_TOKEN của Space. Ô kiểu password, lưu khi bấm "Lưu" như ô URL.
 */
export function BackendTokenField({ value, onSave, required, disabled = false }: BackendTokenFieldProps) {
  const inputId = useId();
  const [draft, setDraft] = useState(value);
  const [visible, setVisible] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const isDirty = draft.trim() !== value;
  const missing = required && value === '';

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(draft.trim()).then(() => setSavedAt(Date.now()));
      }}
    >
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
        Token backend {required ? '' : <span className="font-normal text-slate-500">(chỉ cần cho backend trên cloud)</span>}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          value={draft}
          disabled={disabled}
          placeholder={required ? 'Dán MANGALENS_ACCESS_TOKEN của Space' : 'Để trống khi backend chạy trên máy'}
          onChange={(event) => {
            setDraft(event.target.value);
            setSavedAt(null);
          }}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        <button
          type="button"
          onClick={() => setVisible((shown) => !shown)}
          disabled={disabled}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
        >
          {visible ? 'Ẩn' : 'Hiện'}
        </button>
        <button
          type="submit"
          disabled={disabled || !isDirty}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lưu
        </button>
      </div>
      <p className="min-h-5 text-xs">
        {savedAt !== null ? (
          <span className="text-emerald-600">Đã lưu ✓ — kiểm tra kết nối ở popup.</span>
        ) : missing ? (
          <span className="text-amber-700">Backend trên Hugging Face cần token, chưa nhập thì không dịch được.</span>
        ) : (
          <span className="text-slate-500">Chỉ lưu trên máy này, không đồng bộ qua tài khoản Chrome.</span>
        )}
      </p>
    </form>
  );
}
