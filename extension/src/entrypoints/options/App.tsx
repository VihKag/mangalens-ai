import { useState } from 'react';

import { BrandHeader } from '@/components/BrandHeader';
import { SourceLangSelect } from '@/components/settings/SourceLangSelect';
import { StyleSelect } from '@/components/settings/StyleSelect';
import { TargetLangSelect } from '@/components/settings/TargetLangSelect';
import { useStorageItem } from '@/hooks/useStorageItem';
import { isCloudBackendUrl, isValidBackendUrl } from '@/lib/backendUrl';
import {
  backendTokenItem,
  backendUrlItem,
  displayModeItem,
  glossaryItem,
  prefetchCountItem,
  resetAllSettings,
  sourceLangItem,
  targetLangItem,
  translationStyleItem,
} from '@/storage/settings';
import { isDisplayMode, isPrefetchCount, isSourceLang, isTargetLang, isTranslationStyle } from '@/types/settings';

import { BackendTokenField } from './components/BackendTokenField';
import { BackendUrlField } from './components/BackendUrlField';
import { DisplayModeField } from './components/DisplayModeField';
import { GlossaryField } from './components/GlossaryField';
import { PrefetchField } from './components/PrefetchField';
import { SettingsSection } from './components/SettingsSection';

/**
 * Trang cài đặt (options page), mở trong tab riêng.
 * Dùng chung storage item + component với popup → đổi ở đây, popup tự thấy.
 */
function App() {
  const style = useStorageItem(translationStyleItem, isTranslationStyle);
  const displayMode = useStorageItem(displayModeItem, isDisplayMode);
  const backendUrl = useStorageItem(backendUrlItem, isValidBackendUrl);
  const backendToken = useStorageItem(backendTokenItem);
  const sourceLang = useStorageItem(sourceLangItem, isSourceLang);
  const targetLang = useStorageItem(targetLangItem, isTargetLang);
  const glossary = useStorageItem(glossaryItem);
  const prefetchCount = useStorageItem(prefetchCountItem, isPrefetchCount);
  const [resetError, setResetError] = useState<string | null>(null);

  const isLoaded = style.isLoaded && displayMode.isLoaded && backendUrl.isLoaded && sourceLang.isLoaded && targetLang.isLoaded;
  const storageError = style.error ?? displayMode.error ?? backendUrl.error ?? sourceLang.error ?? targetLang.error ?? resetError;

  async function handleReset() {
    if (!window.confirm('Khôi phục toàn bộ cài đặt về mặc định?')) return;
    try {
      await resetAllSettings();
      setResetError(null);
    } catch (err: unknown) {
      setResetError(`Không khôi phục được: ${String(err)}`);
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 font-sans text-slate-800">
      <BrandHeader subtitle="Cài đặt" />

      {storageError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {storageError}
        </p>
      )}

      <SettingsSection title="Truyện" description="Ngôn ngữ chữ trong ảnh — OCR cần biết để chọn đúng model.">
        <SourceLangSelect
          value={sourceLang.value}
          onChange={(next) => void sourceLang.setValue(next)}
          disabled={!isLoaded}
        />
      </SettingsSection>

      <SettingsSection title="Bản dịch" description="Áp dụng cho các lần dịch tiếp theo.">
        <TargetLangSelect
          value={targetLang.value}
          sourceLang={sourceLang.value}
          onChange={(next) => void targetLang.setValue(next)}
          disabled={!isLoaded}
        />
        <StyleSelect
          value={style.value}
          onChange={(next) => void style.setValue(next)}
          disabled={!isLoaded}
        />
      </SettingsSection>

      <SettingsSection
        title="Từ điển"
        description="AI luôn dịch các tên / thuật ngữ này đúng như bạn ghi — giữ tên nhân vật nhất quán giữa các chương."
      >
        <GlossaryField value={glossary.value} onSave={glossary.setValue} disabled={!glossary.isLoaded} />
      </SettingsSection>

      <SettingsSection title="Hiển thị" description="Bản dịch xuất hiện như thế nào trên trang.">
        <DisplayModeField
          value={displayMode.value}
          onChange={(next) => void displayMode.setValue(next)}
          disabled={!isLoaded}
        />
      </SettingsSection>

      <SettingsSection title="Tốc độ" description="Bớt chờ khi đọc: dịch sẵn trang kế tiếp, đọc thẳng file ảnh.">
        <PrefetchField
          value={prefetchCount.value}
          onChange={(next) => void prefetchCount.setValue(next)}
          disabled={!prefetchCount.isLoaded}
        />
      </SettingsSection>

      <SettingsSection
        title="Backend"
        description="Server Python làm OCR và gọi AI dịch: chạy trên máy bạn, hoặc trên Hugging Face Space của bạn (cần token). API key nằm ở backend, không lưu trong extension."
      >
        <BackendUrlField value={backendUrl.value} onSave={backendUrl.setValue} disabled={!isLoaded} />
        <BackendTokenField
          value={backendToken.value}
          onSave={backendToken.setValue}
          required={isCloudBackendUrl(backendUrl.value)}
          disabled={!backendToken.isLoaded}
        />
      </SettingsSection>

      <footer className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
        <span>Cài đặt được lưu tự động và đồng bộ theo tài khoản Chrome.</span>
        <button
          type="button"
          onClick={() => void handleReset()}
          disabled={!isLoaded}
          className="rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Khôi phục mặc định
        </button>
      </footer>
    </main>
  );
}

export default App;
