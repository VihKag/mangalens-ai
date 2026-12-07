/**
 * Hành động "Đọc chữ" (Phase 4.4) — dùng chung cho nút trong panel (4.5) và phím tắt.
 *
 *   1. Vùng nào CHƯA có ảnh chụp → chụp trước (runCapture, gom theo màn hình như 3.5).
 *   2. Lần lượt gửi từng ảnh qua bg:ocrImage (backend chỉ đọc 1 ảnh mỗi lúc,
 *      gửi song song cũng không nhanh hơn).
 *   3. Lưu kết quả / lỗi theo id vùng vào stores/ocr.ts.
 *
 * 2026-12-07: chạy trong một "lượt" (stores/job.ts) → panel hiện tiến trình, có nút Huỷ.
 * Chế độ "Trong ảnh": đọc xong vùng nào thì gửi xoá chữ vùng đó NGAY, chạy song song lúc AI đang dịch
 * (trước đây chờ có bản dịch mới xoá chữ → người đọc phải chờ thêm một bước).
 */
import { sendToBackground } from '@/messaging/core';
import { displayModeItem, inpaintTextItem, sourceLangItem } from '@/storage/settings';
import { endJob, isJobLive, joinJob } from '@/stores/job';
import { useOcr } from '@/stores/ocr';
import { useRegions } from '@/stores/regions';
import { isSourceLang } from '@/types/settings';

import { runCapture } from './captureActions';
import { requestInpaint } from './inpaintActions';

export async function runOcr(regionIds: readonly string[]): Promise<void> {
  const ocrStore = useOcr.getState();
  if (regionIds.length === 0 || ocrStore.status.kind === 'working') return;
  const job = joinJob('ocr', regionIds);

  const [storedLang, displayMode, inpaintText] = await Promise.all([
    sourceLangItem.getValue(),
    displayModeItem.getValue(),
    inpaintTextItem.getValue(),
  ]);
  const lang = isSourceLang(storedLang) ? storedLang : 'ja';
  const inpaintEarly = displayMode === 'inImage' && inpaintText === true;

  // 1. Chụp các vùng chưa có ảnh.
  const { regions, captures } = useRegions.getState();
  const targets = regions.filter((region) => regionIds.includes(region.id));
  const notCaptured = targets.filter((region) => captures[region.id] === undefined);
  if (notCaptured.length > 0) await runCapture(notCaptured);
  if (!isJobLive(job.id)) return; // user bấm Huỷ trong lúc chụp

  // 2–3. OCR từng vùng.
  let ok = 0;
  let failed = 0;
  useOcr.getState().setStatus({ kind: 'working', done: 0, total: targets.length });
  for (const [index, region] of targets.entries()) {
    const capture = useRegions.getState().captures[region.id];
    if (capture === undefined) {
      useOcr.getState().setError(region.id, 'Chưa chụp được vùng này nên không đọc chữ được.');
      failed += 1;
    } else {
      try {
        const result = await sendToBackground('bg:ocrImage', { dataUrl: capture.dataUrl, lang });
        if (!isJobLive(job.id)) return; // đã huỷ → bỏ kết quả, panel đã về trạng thái chờ
        useOcr.getState().setResult(region.id, { result, lang, capturedAt: capture.capturedAt });
        if (inpaintEarly && !capture.partial && result.lines.length > 0) {
          requestInpaint([{ regionId: region.id, capture, boxes: result.lines.map((line) => line.box) }]);
        }
        ok += 1;
      } catch (err: unknown) {
        if (!isJobLive(job.id)) return;
        useOcr.getState().setError(region.id, err instanceof Error ? err.message : String(err));
        failed += 1;
      }
    }
    useOcr.getState().setStatus({ kind: 'working', done: index + 1, total: targets.length });
  }
  useOcr.getState().setStatus({ kind: 'done', ok, failed });
  if (job.owner) {
    endJob(job.id, ok === 0 ? 'error' : 'done', `Đã đọc chữ ${ok} vùng${failed > 0 ? ` · ${failed} vùng lỗi` : ''}`);
  }
}

/** Đọc chữ mọi vùng hiện có. */
export function ocrAllRegions(): Promise<void> {
  return runOcr(useRegions.getState().regions.map((region) => region.id));
}
