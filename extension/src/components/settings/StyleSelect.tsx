import { useId } from 'react';

import {
  TRANSLATION_STYLE_INFO,
  TRANSLATION_STYLES,
  isTranslationStyle,
  type TranslationStyle,
} from '@/types/settings';

interface StyleSelectProps {
  value: TranslationStyle;
  onChange: (next: TranslationStyle) => void;
  disabled?: boolean;
}

/** Dropdown chọn phong cách dịch. Component "controlled": state nằm ở component cha. */
export function StyleSelect({ value, onChange, disabled = false }: StyleSelectProps) {
  const selectId = useId(); // id duy nhất để nối <label> với <select>

  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block text-sm font-medium text-slate-700">
        Phong cách dịch
      </label>
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (isTranslationStyle(next)) onChange(next);
        }}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:opacity-50"
      >
        {TRANSLATION_STYLES.map((style) => (
          <option key={style} value={style}>
            {TRANSLATION_STYLE_INFO[style].label}
          </option>
        ))}
      </select>
      <p className="text-xs text-slate-500">{TRANSLATION_STYLE_INFO[value].hint}</p>
    </div>
  );
}
