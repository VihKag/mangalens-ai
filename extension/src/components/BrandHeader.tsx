import { browser } from 'wxt/browser';

interface BrandHeaderProps {
  /** Dòng phụ dưới tên extension. Mặc định hiển thị version. */
  subtitle?: string;
}

/** Logo + tên extension. Dùng chung cho popup và options page. */
export function BrandHeader({ subtitle }: BrandHeaderProps) {
  // Version đọc từ manifest (WXT lấy từ package.json) — không hardcode.
  const version = browser.runtime.getManifest().version;

  return (
    <header className="flex items-center gap-2">
      <div
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white"
      >
        ML
      </div>
      <div>
        <h1 className="text-base font-semibold leading-tight">MangaLens AI</h1>
        <p className="text-xs text-slate-500">{subtitle ?? `v${version}`}</p>
      </div>
    </header>
  );
}
