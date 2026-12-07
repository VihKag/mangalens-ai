/**
 * Nút Huỷ (2026-12-07): kết thúc lượt đang chạy và trả các bước về trạng thái chờ ngay,
 * để user bắt đầu lượt mới được luôn. Request đang gửi tới backend vẫn chạy nốt, nhưng
 * runOcr / runTranslate thấy lượt đã hết (isJobLive) → bỏ kết quả, không ghi gì.
 */
import { cancelJob } from '@/stores/job';
import { useOcr } from '@/stores/ocr';
import { useTranslation } from '@/stores/translation';

export function cancelCurrentJob(): void {
  cancelJob();
  if (useOcr.getState().status.kind === 'working') useOcr.getState().setStatus({ kind: 'idle' });
  if (useTranslation.getState().status.kind === 'working') useTranslation.getState().setStatus({ kind: 'idle' });
}
