import { DISPLAY_MODE_INFO, DISPLAY_MODES, type DisplayMode } from '@/types/settings';

interface DisplayModeFieldProps {
  value: DisplayMode;
  onChange: (next: DisplayMode) => void;
  disabled?: boolean;
}

/** Nhóm radio chọn cách hiển thị. Chế độ chưa làm (available: false) bị khoá. */
export function DisplayModeField({ value, onChange, disabled = false }: DisplayModeFieldProps) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="sr-only">Cách hiển thị bản dịch</legend>
      {DISPLAY_MODES.map((mode) => {
        const info = DISPLAY_MODE_INFO[mode];
        const isSelected = value === mode;
        return (
          <label
            key={mode}
            className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
              isSelected ? 'border-brand-500 bg-brand-50' : 'border-slate-200'
            } ${info.available ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
          >
            <input
              type="radio"
              name="displayMode"
              value={mode}
              checked={isSelected}
              disabled={!info.available}
              onChange={() => onChange(mode)}
              className="mt-0.5 accent-brand-600"
            />
            <span>
              <span className="block font-medium text-slate-800">
                {info.label}
                {!info.available && <span className="ml-2 text-xs font-normal text-slate-500">(sắp có)</span>}
              </span>
              <span className="block text-slate-500">{info.hint}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
