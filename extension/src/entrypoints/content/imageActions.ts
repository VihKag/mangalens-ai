/**
 * "Dịch ảnh đang thấy" (Phase 9.3) — dùng chung cho nút trên panel và phím Alt+Shift+A.
 *
 *   1. Chọn ảnh: các ảnh đang được chọn (chế độ chọn ảnh) nếu có ảnh nào đang hiện,
 *      không thì mọi ảnh truyện đang hiện trên màn hình.
 *   2. Mỗi ảnh → một vùng = phần ảnh đang nhìn thấy (features/region-selection/wholeImage.ts),
 *      xếp trên → dưới, trái → phải; đã có vùng gần trùng thì dùng lại (bấm lại = dịch lại từ cache).
 *   3. runTranslate: tự chụp → OCR (gom bong bóng, thứ tự đọc — 9.1) → dịch từng bong bóng (9.2).
 *
 * 2026-12-08: ảnh đọc được file gốc → vùng = CẢ ảnh, pixel lấy từ file (fullImageActions.ts).
 */
import { getImageElement } from '@/features/image-detection/imageRegistry';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { isSameRect, visiblePartAsRegion, type RelativeRect } from '@/features/region-selection/wholeImage';
import { useImageSelection } from '@/stores/imageSelection';
import { failJob, useJob } from '@/stores/job';
import { nextRegionId, useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';

import { prepareFullImageRegion } from './fullImageActions';
import { runTranslate } from './translateActions';

interface Candidate {
  imageId: string;
  rect: RelativeRect;
  top: number;
  left: number;
}

function visibleCandidates(imageIds: Iterable<string>): Candidate[] {
  const candidates: Candidate[] = [];
  for (const imageId of imageIds) {
    const image = getImageElement(imageId);
    if (image === undefined) continue;
    const visible = getVisibleBox(image);
    if (visible === null) continue;
    const rect = visiblePartAsRegion(image.getBoundingClientRect(), visible);
    if (rect !== null) candidates.push({ imageId, rect, top: visible.top, left: visible.left });
  }
  return candidates.sort((a, b) => a.top - b.top || a.left - b.left);
}

export async function translateVisibleImages(): Promise<void> {
  if (useTranslation.getState().status.kind === 'working' || useJob.getState().active !== null) return;

  const { selectedIds, detectedIds } = useImageSelection.getState();
  const selected = visibleCandidates(selectedIds.filter((id) => detectedIds.has(id)));
  const candidates = selected.length > 0 ? selected : visibleCandidates(detectedIds);
  if (candidates.length === 0) {
    const message = 'Không thấy ảnh truyện nào đang hiện trên màn hình (cần thấy ít nhất 100×100 px).';
    useTranslation.getState().setStatus({ kind: 'error', message });
    failJob('translate', message);
    return;
  }

  const regionIds: string[] = [];
  for (const candidate of candidates) {
    // 2026-12-08: đọc được file ảnh → dịch TRỌN ảnh từ file (nét hơn, không chụp màn hình, cache OCR được;
    // ảnh đã được dịch trước thì dùng luôn). Không được → phần đang thấy, chụp màn hình như cũ.
    const full = await prepareFullImageRegion(candidate.imageId);
    if (full !== null) {
      regionIds.push(full);
      continue;
    }
    const store = useRegions.getState();
    const existing = store.regions.find((region) => region.imageId === candidate.imageId && isSameRect(region, candidate.rect));
    if (existing !== undefined) {
      regionIds.push(existing.id);
      continue;
    }
    const id = nextRegionId();
    store.addRegion({ id, imageId: candidate.imageId, ...candidate.rect });
    regionIds.push(id);
  }
  await runTranslate(regionIds);
}
