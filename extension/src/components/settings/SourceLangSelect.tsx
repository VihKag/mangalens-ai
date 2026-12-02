import { useId } from 'react';

import type { SourceLang } from '@/messaging/protocol';
import { SOURCE_LANG_INFO, SOURCE_LANGS, isSourceLang } from '@/types/settings';

interface SourceLangSelectProps {
  value: SourceLang;
  onChange: (next: SourceLang) => void;
  disabled?: boolean;
}

/** Dropdown chọn ngôn ngữ chữ trong truyện (đầu vào OCR). Giống StyleSelect: component "controlled". */
export function SourceLangSelect({ value, onChange, disabled = false }: SourceLangSelectProps) {
  const selectId = useId();

  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block text-sm font-medium text-slate-700">
        Ngôn ngữ của truyện
      </label>
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (isSourceLang(next)) onChange(next);
        }}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:opacity-50"
      >
        {SOURCE_LANGS.map((lang) => (
          <option key={lang} value={lang}>
            {SOURCE_LANG_INFO[lang].label}
          </option>
        ))}
      </select>
      <p className="text-xs text-slate-500">{SOURCE_LANG_INFO[value].hint} OCR dùng model riêng cho từng ngôn ngữ.</p>
    </div>
  );
}
