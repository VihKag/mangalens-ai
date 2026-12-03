import { getImageElement } from '@/features/image-detection/imageRegistry';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { useEffect } from 'react';

import { blockTexts } from '@/features/translation-overlay/blocks';
import {
  bubbleArea,
  fitText,
  textAreaInRegion,
  textColorsFor,
  widenBox,
  type MeasureText,
} from '@/features/translation-overlay/layout';
import { useStorageItem } from '@/hooks/useStorageItem';
import { displayModeItem, inpaintTextItem } from '@/storage/settings';
import { freshInpaint, useInpaint, type RegionInpaint } from '@/stores/inpaint';
import { useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';
import { isDisplayMode, type DisplayMode } from '@/types/settings';

import { requestInpaint } from '../inpaintActions';
import { useLayoutTick } from '../useLayoutTick';
import { useShownTranslations, type ShownTranslation } from '../useShownTranslations';

/** Font khai báo rõ (không thừa hưởng font trang) để đo bằng canvas đúng như khi vẽ. */
const FONT_FAMILY = '"Segoe UI", Roboto, Arial, sans-serif';
const FONT_WEIGHT = 600;
const LINE_HEIGHT = 1.2;
const INNER_PADDING_PX = 4;

let measureContext: CanvasRenderingContext2D | null | undefined;

/** Đo chữ bằng canvas (cùng font với khi vẽ); không có canvas → ước lượng. */
const measureText: MeasureText = (text, fontSize) => {
  if (measureContext === undefined) measureContext = document.createElement('canvas').getContext('2d');
  if (measureContext === null) return text.length * fontSize * 0.55;
  measureContext.font = `${FONT_WEIGHT} ${fontSize}px ${FONT_FAMILY}`;
  return measureContext.measureText(text).width;
};

interface ScreenBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** clip-path cắt phần hộp nằm ngoài phần ảnh nhìn thấy (giống RegionOverlay). */
function clipToVisible(box: ScreenBox, visible: { top: number; right: number; bottom: number; left: number }) {
  const clip = {
    top: Math.max(0, visible.top - box.top),
    right: Math.max(0, box.left + box.width - visible.right),
    bottom: Math.max(0, box.top + box.height - visible.bottom),
    left: Math.max(0, visible.left - box.left),
  };
  if (clip.top >= box.height || clip.bottom >= box.height || clip.left >= box.width || clip.right >= box.width) {
    return null; // không thấy chút nào
  }
  const needsClip = clip.top > 0 || clip.right > 0 || clip.bottom > 0 || clip.left > 0;
  return needsClip ? `inset(${clip.top}px ${clip.right}px ${clip.bottom}px ${clip.left}px)` : undefined;
}

interface ItemProps {
  item: ShownTranslation;
  mode: DisplayMode;
  /** Ảnh vùng đã xoá chữ gốc (Phase 8) — chỉ dùng ở chế độ inImage. */
  cleaned: RegionInpaint | undefined;
}

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

function TranslationBox({ item, mode, cleaned }: ItemProps) {
  const image = getImageElement(item.region.imageId);
  if (image === undefined) return null;
  const visible = getVisibleBox(image);
  if (visible === null) return null;

  const rect = image.getBoundingClientRect();
  const region: ScreenBox = {
    left: rect.left + item.region.x * rect.width,
    top: rect.top + item.region.y * rect.height,
    width: item.region.width * rect.width,
    height: item.region.height * rect.height,
  };
  if (region.width < 4 || region.height < 4) return null;

  if (mode === 'popup') {
    // Khung nổi ngay dưới vùng; sát đáy màn hình → đặt lên trên vùng.
    const regionClip = clipToVisible(region, visible);
    if (regionClip === null) return null;
    const below = region.top + region.height + 4;
    const placeAbove = below > window.innerHeight - 80;
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed z-[2147483646] rounded-md bg-slate-900/90 px-2 py-1 text-[13px] leading-snug whitespace-pre-line text-white shadow-lg"
        style={{
          left: Math.max(4, Math.min(region.left, window.innerWidth - 324)),
          top: placeAbove ? region.top - 4 : below,
          transform: placeAbove ? 'translateY(-100%)' : undefined,
          minWidth: Math.min(region.width, 320),
          maxWidth: 320,
          fontFamily: FONT_FAMILY,
        }}
      >
        <span className="mr-1 text-[10px] font-bold text-amber-300">V{item.order}</span>
        {item.text}
      </div>
    );
  }

  // inImage: đặt chữ đúng chỗ chữ gốc (theo khung dòng OCR), nới ngang nếu chữ gốc dọc/hẹp.
  // Phase 9.2: vùng nhiều bong bóng → mỗi đoạn bản dịch vào khung bong bóng của nó;
  // không ghép được (số đoạn lệch, ảnh chụp một phần) → cả vùng một khối như Phase 7.
  // 2026-12-03: đã xoá chữ và backend tìm được lòng bong bóng → chữ dịch lấp đầy bong bóng
  // (như bản scan dịch); không thì khung chữ gốc nới ngang như Phase 7.
  const ocr = item.ocr.result;
  const perBlock = item.partialCapture ? null : blockTexts(item.text, ocr);
  const pieces = (
    perBlock ?? [
      {
        text: item.text,
        boxes: item.partialCapture ? [] : ocr.lines.map((line) => line.box),
        lines: item.partialCapture ? [] : ocr.lines.map((_, index) => index),
      },
    ]
  ).map((piece) => ({
    text: piece.text,
    relative:
      (cleaned === undefined ? null : bubbleArea(piece.lines, cleaned.result.bubbles, ocr.image)) ??
      widenBox(
        textAreaInRegion(piece.boxes, ocr.image) ?? { x: 0, y: 0, width: 1, height: 1 },
        region.width / region.height,
      ),
  }));

  // Phase 8: có ảnh đã xoá chữ → đặt ảnh đó đè đúng lên vùng, chữ dịch nền trong suốt.
  // Chưa có (đang xoá / lỗi / ảnh chụp một phần) → che bằng nền trắng như Phase 7.
  const regionClip = cleaned === undefined ? null : clipToVisible(region, visible);
  const colors = cleaned === undefined ? null : textColorsFor(cleaned.result.background);
  const halo = colors === null ? undefined : `0 0 2px ${colors.halo}, 0 0 2px ${colors.halo}, 0 0 3px ${colors.halo}`;

  return (
    <>
      {cleaned !== undefined && regionClip !== null && (
        <img
          alt=""
          aria-hidden="true"
          src={cleaned.result.dataUrl}
          className="pointer-events-none fixed z-[2147483646] select-none"
          style={{
            left: region.left,
            top: region.top,
            width: region.width,
            height: region.height,
            maxWidth: 'none',
            clipPath: regionClip,
          }}
        />
      )}
      {pieces.map((piece, pieceIndex) => {
        const box: ScreenBox = {
          left: region.left + piece.relative.x * region.width,
          top: region.top + piece.relative.y * region.height,
          width: piece.relative.width * region.width,
          height: piece.relative.height * region.height,
        };
        const clipPath = clipToVisible(box, visible);
        if (clipPath === null) return null;
        const fitted = fitText(
          piece.text,
          Math.max(1, box.width - INNER_PADDING_PX * 2),
          Math.max(1, box.height - INNER_PADDING_PX * 2),
          measureText,
          { minFontSize: 9, maxFontSize: 30, lineHeight: LINE_HEIGHT },
        );
        return (
          <div
            key={pieceIndex}
            aria-hidden="true"
            className={`pointer-events-none fixed z-[2147483646] flex flex-col items-center justify-center overflow-hidden text-center ${
              colors === null ? 'rounded-lg bg-white text-black' : ''
            }`}
            style={{
              left: box.left,
              top: box.top,
              width: box.width,
              height: box.height,
              padding: INNER_PADDING_PX,
              clipPath,
              fontFamily: FONT_FAMILY,
              fontWeight: FONT_WEIGHT,
              fontSize: fitted.fontSize,
              lineHeight: LINE_HEIGHT,
              color: colors?.color,
              textShadow: halo,
              // Không đủ chỗ cả ở cỡ nhỏ nhất → viền đỏ nhạt để user biết nên khoanh vùng rộng hơn.
              boxShadow: fitted.overflow ? 'inset 0 0 0 1px rgb(239 68 68 / 0.6)' : undefined,
            }}
          >
            {fitted.lines.map((line, index) => (
              <span key={index} className="block whitespace-nowrap">
                {line}
              </span>
            ))}
          </div>
        );
      })}
    </>
  );
}

/**
 * Vẽ bản dịch lên trang (Phase 7). Hai chế độ theo setting `displayMode`:
 *  - popup:   khung nổi dưới vùng, không che ảnh.
 *  - inImage: chữ Việt tự co cỡ đặt đúng chỗ chữ gốc. Phase 8: chữ gốc được xoá thật
 *             (backend inpaint, tự gửi khi cần — setting `inpaintText`); chờ / lỗi → nền trắng che.
 * Ẩn khi: user tắt (Alt+Shift+H / nút trên panel) hoặc đang khoanh vùng (để chỉnh vùng).
 * Lúc chụp màn hình cả UI bị giấu (ContentApp) → bản dịch không lọt vào ảnh OCR.
 */
export function TranslationOverlay() {
  const shown = useShownTranslations();
  const overlayVisible = useTranslation((state) => state.overlayVisible);
  const isDrawing = useRegions((state) => state.isDrawing);
  const displayMode = useStorageItem(displayModeItem, isDisplayMode);
  const inpaintText = useStorageItem(inpaintTextItem, isBoolean);
  const inpaintResults = useInpaint((state) => state.results);
  const isActive = overlayVisible && !isDrawing && shown.length > 0;
  const showCleaned = displayMode.value === 'inImage' && inpaintText.isLoaded && inpaintText.value;
  useLayoutTick(isActive);

  // Xoá chữ các vùng đang hiện (chỉ ảnh chụp trọn vùng: toạ độ dòng OCR khớp cả vùng).
  // `shown` là mảng mới mỗi lần render → so bằng khoá chuỗi để effect không chạy mỗi frame cuộn.
  const jobs =
    showCleaned && isActive
      ? shown
          .filter((item) => !item.partialCapture && item.ocr.result.lines.length > 0)
          .map((item) => ({
            regionId: item.region.id,
            capture: item.capture,
            boxes: item.ocr.result.lines.map((line) => line.box),
          }))
      : [];
  const jobsKey = jobs.map((job) => `${job.regionId}@${job.capture.capturedAt}`).join('|');
  useEffect(() => {
    if (jobs.length > 0) requestInpaint(jobs);
    // Cố ý chỉ phụ thuộc jobsKey: chạy lại khi tập vùng / ảnh chụp đổi, không phải mỗi lần render.
  }, [jobsKey]);

  if (!isActive) return null;
  return (
    <>
      {shown.map((item) => (
        <TranslationBox
          key={item.region.id}
          item={item}
          mode={displayMode.value}
          cleaned={showCleaned ? freshInpaint(inpaintResults[item.region.id], item.capture) : undefined}
        />
      ))}
    </>
  );
}
