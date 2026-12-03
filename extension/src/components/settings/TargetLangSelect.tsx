import { useId } from 'react';

import type { SourceLang, TargetLang } from '@/messaging/protocol';
import { TARGET_LANG_INFO, TARGET_LANGS, isTargetLang } from '@/types/settings';

interface TargetLangSelectProps {
  value: TargetLang;
  /** Ngôn ngữ truyện — không cho chọn trùng. */
  sourceLang: SourceLang;
  onChange: (next: TargetLang) => void;
  disabled?: boolean;
}

/** Dropdown chọn ngôn ngữ bản dịch (2026-12-03). Component "controlled" như SourceLangSelect. */
export function TargetLangSelect({ value, sourceLang, onChange, disabled = false }: TargetLangSelectProps) {
  const selectId = useId();

  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block text-sm font-medium text-slate-700">
        Dịch sang
      </label>
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (isTargetLang(next)) onChange(next);
        }}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:opacity-50"
      >
        {TARGET_LANGS.map((lang) => (
          <option key={lang} value={lang} disabled={lang === sourceLang}>
            {TARGET_LANG_INFO[lang].label}
          </option>
        ))}
      </select>
      {value === sourceLang && (
        <p className="text-xs text-red-600">Trùng ngôn ngữ truyện — chọn ngôn ngữ khác.</p>
      )}
    </div>
  );
}
