import { getImageElement } from '@/features/image-detection/imageRegistry';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { fitText, textAreaInRegion, widenBox, type MeasureText } from '@/features/translation-overlay/layout';
import { useStorageItem } from '@/hooks/useStorageItem';
import { displayModeItem } from '@/storage/settings';
import { useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';
import { isDisplayMode, type DisplayMode } from '@/types/settings';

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
}

function TranslationBox({ item, mode }: ItemProps) {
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
        className="pointer-events-none fixed z-[2147483646] rounded-md bg-slate-900/90 px-2 py-1 text-[13px] leading-snug text-white shadow-lg"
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

  // inImage: che chỗ có chữ gốc (theo khung dòng OCR), nới ngang nếu chữ gốc dọc/hẹp.
  const ocrImage = item.ocr.result.image;
  const textArea = item.partialCapture
    ? null
    : textAreaInRegion(
        item.ocr.result.lines.map((line) => line.box),
        ocrImage,
      );
  const relative = widenBox(textArea ?? { x: 0, y: 0, width: 1, height: 1 }, region.width / region.height);
  const box: ScreenBox = {
    left: region.left + relative.x * region.width,
    top: region.top + relative.y * region.height,
    width: relative.width * region.width,
    height: relative.height * region.height,
  };
  const clipPath = clipToVisible(box, visible);
  if (clipPath === null) return null;

  const fitted = fitText(
    item.text,
    Math.max(1, box.width - INNER_PADDING_PX * 2),
    Math.max(1, box.height - INNER_PADDING_PX * 2),
    measureText,
    { minFontSize: 8, maxFontSize: 28, lineHeight: LINE_HEIGHT },
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-[2147483646] flex flex-col items-center justify-center overflow-hidden rounded-lg bg-white text-center text-black"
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
}

/**
 * Vẽ bản dịch lên trang (Phase 7). Hai chế độ theo setting `displayMode`:
 *  - popup:   khung nổi dưới vùng, không che ảnh.
 *  - inImage: nền trắng che đúng chỗ chữ gốc, chữ Việt tự co cỡ cho vừa.
 * Ẩn khi: user tắt (Alt+Shift+H / nút trên panel) hoặc đang khoanh vùng (để chỉnh vùng).
 * Lúc chụp màn hình cả UI bị giấu (ContentApp) → bản dịch không lọt vào ảnh OCR.
 */
export function TranslationOverlay() {
  const shown = useShownTranslations();
  const overlayVisible = useTranslation((state) => state.overlayVisible);
  const isDrawing = useRegions((state) => state.isDrawing);
  const displayMode = useStorageItem(displayModeItem, isDisplayMode);
  const isActive = overlayVisible && !isDrawing && shown.length > 0;
  useLayoutTick(isActive);

  if (!isActive) return null;
  return (
    <>
      {shown.map((item) => (
        <TranslationBox key={item.region.id} item={item} mode={displayMode.value} />
      ))}
    </>
  );
}
