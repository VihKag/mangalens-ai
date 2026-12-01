/**
 * Chế độ "chọn ảnh" (2.4) và "khoanh vùng" (3.1) đều chặn chuột trên ảnh
 * → không được bật cùng lúc. Bật chế độ này thì tắt chế độ kia.
 * Đặt ở file riêng để hai store không phải import lẫn nhau.
 */
import { useImageSelection } from './imageSelection';
import { useRegions } from './regions';

export function enterPickMode(): void {
  useRegions.getState().stopDrawing();
  useImageSelection.getState().startPicking();
}

export function enterRegionMode(): void {
  useImageSelection.getState().stopPicking();
  useRegions.getState().startDrawing();
}
