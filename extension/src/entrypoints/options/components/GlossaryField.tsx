import { useEffect, useId, useState } from 'react';

import { parseGlossary } from '@/lib/glossary';

interface GlossaryFieldProps {
  value: string;
  onSave: (next: string) => Promise<void>;
  disabled?: boolean;
}

const PLACEHOLDER = `ナルト = Naruto   # nhân vật chính
木ノ葉 = Làng Lá
오빠 = anh
师父 = sư phụ`;

/** Ô soạn từ điển tên riêng (giống BackendUrlField: sửa bản nháp, bấm Lưu mới ghi). */
export function GlossaryField({ value, onSave, disabled = false }: GlossaryFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(false);
  useEffect(() => setDraft(value), [value]);

  const { entries, invalidLines } = parseGlossary(draft);
  const isDirty = draft !== value;

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        Từ điển tên riêng / thuật ngữ
      </label>
      <textarea
        id={id}
        value={draft}
        disabled={disabled}
        rows={8}
        spellCheck={false}
        placeholder={PLACEHOLDER}
        onChange={(event) => {
          setDraft(event.target.value);
          setSaved(false);
        }}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Mỗi dòng: <code>chữ gốc = bản dịch</code>, sau <code>#</code> là ghi chú. Đang có {entries.length} mục.
          {invalidLines.length > 0 && (
            <span className="text-red-600"> Dòng sai định dạng: {invalidLines.join(', ')}.</span>
          )}
          {saved && <span className="text-emerald-600"> Đã lưu ✓</span>}
        </p>
        <button
          type="button"
          disabled={disabled || !isDirty}
          onClick={() => void onSave(draft).then(() => setSaved(true))}
          className="shrink-0 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lưu
        </button>
      </div>
    </div>
  );
}
