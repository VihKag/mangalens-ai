import { beforeEach, describe, expect, it } from 'vitest';

import { beginJob, cancelJob, endJob, failJob, isJobLive, joinJob, useJob } from './job';

beforeEach(() => useJob.setState({ active: null, last: null }));

describe('job store', () => {
  it('hàm ngoài cùng mở lượt, hàm lồng bên trong dùng chung lượt đó', () => {
    const outer = joinJob('translate', ['a', 'b'], 1000);
    const inner = joinJob('ocr', ['a'], 1100);
    expect(outer.owner).toBe(true);
    expect(inner).toEqual({ id: outer.id, owner: false });
    expect(useJob.getState().active).toMatchObject({ kind: 'translate', regionIds: ['a', 'b'], startedAt: 1000 });
  });

  it('endJob ghi kết quả + thời gian chạy', () => {
    const id = beginJob('ocr', ['a'], 1000);
    expect(id).not.toBeNull();
    endJob(id ?? -1, 'done', 'Đã đọc chữ 1 vùng', 3500);
    expect(useJob.getState().active).toBeNull();
    expect(useJob.getState().last).toMatchObject({ outcome: 'done', message: 'Đã đọc chữ 1 vùng', elapsedMs: 2500 });
  });

  it('Huỷ: lượt hết hiệu lực ngay, kết quả về sau không ghi đè', () => {
    const id = beginJob('translate', ['a'], 0) ?? -1;
    cancelJob(1200);
    expect(isJobLive(id)).toBe(false);
    expect(useJob.getState().last).toMatchObject({ outcome: 'cancelled', elapsedMs: 1200 });
    endJob(id, 'done', 'muộn', 5000);
    expect(useJob.getState().last?.outcome).toBe('cancelled');
  });

  it('huỷ xong mở được lượt mới; lượt cũ vẫn không còn hiệu lực', () => {
    const first = beginJob('translate', ['a'], 0) ?? -1;
    cancelJob(10);
    const second = beginJob('translate', ['a'], 20) ?? -1;
    expect(second).not.toBe(first);
    expect(isJobLive(first)).toBe(false);
    expect(isJobLive(second)).toBe(true);
  });

  it('failJob báo lỗi như một lượt kết thúc ngay', () => {
    failJob('translate', 'Không thấy ảnh', 50);
    expect(useJob.getState()).toMatchObject({ active: null, last: { outcome: 'error', message: 'Không thấy ảnh', elapsedMs: 0 } });
  });
});
