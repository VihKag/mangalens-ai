/**
 * Hành động "chụp vùng" dùng chung cho nút trong panel và phím tắt (Phase 3.6).
 */
import { useCaptureJob } from '@/stores/captureJob';
import { endJob, joinJob } from '@/stores/job';
import { useRegions, type Region } from '@/stores/regions';

import { captureRegionsOnPage } from './regionCapture';

/** Chụp danh sách vùng; bỏ qua nếu đang có lượt chụp khác chạy. */
export async function runCapture(list: readonly Region[]): Promise<void> {
  const job = useCaptureJob.getState();
  if (list.length === 0 || job.status.kind === 'working') return;

  const run = joinJob('capture', list.map((region) => region.id));
  job.setStatus({ kind: 'working', done: 0, total: list.length });
  const report = await captureRegionsOnPage(list, (done, total) =>
    useCaptureJob.getState().setStatus({ kind: 'working', done, total }),
  );

  const regions = useRegions.getState();
  for (const [id, result] of report.captures) regions.setCapture(id, result);
  useCaptureJob.getState().setErrors(
    list.map((region) => region.id),
    report.errors,
  );
  useCaptureJob.getState().setStatus({
    kind: 'done',
    ok: report.captures.size,
    failed: report.errors.size,
    screenshots: report.screenshots,
  });
  if (run.owner) {
    const failed = report.errors.size > 0 ? ` · ${report.errors.size} vùng lỗi` : '';
    endJob(run.id, report.captures.size === 0 ? 'error' : 'done', `Đã chụp ${report.captures.size} vùng${failed}`);
  }
}

/** Chụp mọi vùng hiện có. */
export function captureAllRegions(): Promise<void> {
  return runCapture(useRegions.getState().regions);
}
