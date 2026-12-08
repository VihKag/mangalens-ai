/**
 * HỢP ĐỒNG MESSAGE (message contract) giữa các context của extension.
 *
 * Mỗi dòng trong ProtocolMap = 1 loại message:
 *   'tên': { request: <dữ liệu gửi đi>; response: <dữ liệu trả về> }
 *
 * Quy ước tiền tố — ai là NGƯỜI NHẬN:
 *   bg:*       → background service worker xử lý (popup/content gửi tới)
 *   content:*  → content script trong tab xử lý (background gửi tới)
 *
 * Thêm message mới = thêm 1 dòng ở đây; TypeScript sẽ bắt buộc
 * người gửi truyền đúng payload và người nhận trả đúng kiểu.
 */
import type { BackendStatus } from '@/types/backend';

export interface HealthCheckResult {
  status: Extract<BackendStatus, 'online' | 'offline'>;
  /** URL đã gọi, vd. http://127.0.0.1:8000/health */
  url: string;
  /** Thời gian phản hồi (chỉ có khi online). */
  latencyMs?: number;
  /** Phiên bản backend (chỉ có khi online). */
  version?: string;
  /** Lý do offline. */
  error?: string;
}

export interface ActivateTabResult {
  /**
   * 'injected': vừa inject content script; 'shown': script đã có sẵn, chỉ hiện lại UI;
   * 'pdf': tab đang mở PDF → chuyển sang trình xem PDF của MangaLens (2026-12-03).
   */
  action: 'injected' | 'shown' | 'pdf';
}

/** Số liệu ảnh của trang hiện tại, gửi cho popup (Phase 2.5). */
export interface PageImageStats {
  /** Panel MangaLens đang mở trên trang (watcher đang chạy). */
  panelOpen: boolean;
  /** Số ảnh truyện phát hiện được. */
  detected: number;
  /** Số <img> bị loại (icon, ẩn, chưa tải…). */
  skipped: number;
  /** Số ảnh đang được chọn. */
  selected: number;
  /** Số ảnh truyện đang nằm trên màn hình; null khi panel đóng (không theo dõi). */
  visible: number | null;
  /** Đang ở chế độ chọn ảnh. */
  isPicking: boolean;
}

/**
 * Yêu cầu chụp các vùng (Phase 3.4–3.5). Toạ độ CSS px so với viewport.
 * Nhiều vùng cùng nằm trên màn hình → chụp MỘT lần, cắt nhiều mảnh
 * (Chrome chỉ cho captureVisibleTab tối đa 2 lần/giây).
 */
export interface CaptureRegionsRequest {
  rects: { x: number; y: number; width: number; height: number }[];
  /** window.innerWidth lúc chụp — background dùng để đo tỉ lệ ảnh chụp. */
  viewportWidth: number;
}

export interface CroppedImage {
  /** Ảnh vùng đã cắt, PNG dạng data URL. */
  dataUrl: string;
  /** Kích thước ảnh cắt (pixel thật). */
  width: number;
  height: number;
}

export interface CaptureRegionsResult {
  /** Tỉ lệ CSS px → pixel ảnh chụp đã đo được. */
  scale: number;
  /** Cùng thứ tự với `rects` trong yêu cầu. */
  crops: CroppedImage[];
}

/** Ngôn ngữ chữ trong ảnh — khớp với backend (`?lang=` của POST /ocr). */
export type SourceLang = 'ja' | 'ko' | 'zh' | 'en';

/** Ngôn ngữ ĐÍCH của bản dịch (2026-12-03) — khớp `targetLang` của POST /translate. */
export type TargetLang = 'vi' | 'en' | 'ja' | 'ko' | 'zh';

/** Một dòng chữ OCR đọc được (Phase 4.4). `box` = [x1, y1, x2, y2] theo pixel ảnh gửi lên. */
export interface OcrLine {
  text: string;
  score: number;
  box: [number, number, number, number];
}

/** Một khối chữ = một bong bóng (Phase 9.1). `lines` = chỉ số vào `OcrResult.lines`, theo thứ tự đọc. */
export interface OcrBlock {
  box: [number, number, number, number];
  lines: number[];
  vertical: boolean;
}

/**
 * Đúng định dạng JSON mà backend trả ở POST /ocr (backend/app/api/ocr.py).
 * Từ Phase 9.1: `lines` đã theo thứ tự đọc, `text` = các khối cách nhau một dòng trống.
 */
export interface OcrResult {
  lang: SourceLang;
  engine: string;
  text: string;
  elapsedMs: number;
  image: { width: number; height: number };
  lines: OcrLine[];
  /** Không có ở backend cũ (trước Phase 9.1). */
  blocks?: OcrBlock[];
}

export interface OcrImageRequest {
  /** Ảnh vùng (PNG data URL — chính là ảnh chụp ở Phase 3). */
  dataUrl: string;
  lang: SourceLang;
}

/** Phong cách dịch — trùng với types/settings.ts và backend (Style). */
export type TranslationStyleName = 'natural' | 'casual' | 'formal' | 'literal' | 'manga';

export interface GlossaryEntry {
  source: string;
  target: string;
  note?: string;
}

/** Yêu cầu dịch (Phase 5.3). Các mục theo THỨ TỰ ĐỌC; `id` = id vùng. */
export interface TranslateRequest {
  lang: SourceLang;
  /** Mặc định 'vi'. */
  targetLang?: TargetLang;
  style: TranslationStyleName;
  items: { id: string; text: string }[];
  /** Vài câu gốc ngay trước các mục này — để AI hiểu ngữ cảnh khi chỉ dịch 1 vùng. */
  context?: string[];
  /** true = bỏ qua cache, bắt AI dịch lại (nút ↻). */
  force?: boolean;
}

export interface TranslateResult {
  items: { id: string; translation: string; fromCache: boolean }[];
  /** Provider đã dịch các mục KHÔNG lấy từ cache ("cache" nếu tất cả từ cache). */
  provider: string;
  model: string;
  elapsedMs: number;
}

/** Khung một dòng chữ [x1, y1, x2, y2] theo pixel ảnh (giống OcrLine.box). */
export type PixelBox = [number, number, number, number];

/** Yêu cầu xoá chữ gốc trong ảnh vùng (Phase 8.2) — `boxes` = khung các dòng OCR của CÙNG ảnh. */
export interface InpaintRequest {
  dataUrl: string;
  boxes: PixelBox[];
}

export interface InpaintResult {
  engine: string;
  /** Ảnh đã xoá chữ (PNG data URL), cùng kích thước ảnh gửi lên. */
  dataUrl: string;
  width: number;
  height: number;
  /** Màu nền quanh chữ (R, G, B) — chọn màu chữ dịch cho dễ đọc. */
  background: [number, number, number];
  /** Tỉ lệ pixel đã bị tô lại (0–1). */
  maskRatio: number;
  elapsedMs: number;
  /**
   * 2026-12-03: với MỖI khung trong `boxes` — khung trong lòng bong bóng chứa dòng đó (pixel ảnh),
   * null nếu không có bong bóng rõ ràng. Backend cũ không trả → [].
   */
  bubbles: (PixelBox | null)[];
}

export interface ProtocolMap {
  'bg:healthCheck': { request: undefined; response: HealthCheckResult };
  'bg:activateTab': { request: { tabId: number }; response: ActivateTabResult };
  /** Content script phát hiện trang là PDF (URL không đuôi .pdf) → mở trình xem PDF ở tab đó. */
  'bg:openPdf': { request: { url: string }; response: undefined };
  /** Content gửi: background chụp tab của người gửi MỘT lần và cắt từng vùng. */
  'bg:captureRegions': { request: CaptureRegionsRequest; response: CaptureRegionsResult };
  /** Content gửi ảnh vùng: background chuyển lên backend POST /ocr (quyết định D5). */
  'bg:ocrImage': { request: OcrImageRequest; response: OcrResult };
  /** Dịch chữ các vùng: background tra cache, phần còn lại gửi backend POST /translate. */
  'bg:translate': { request: TranslateRequest; response: TranslateResult };
  /** Xoá chữ gốc trong ảnh vùng: background gửi backend POST /inpaint (Phase 8.2). */
  'bg:inpaint': { request: InpaintRequest; response: InpaintResult };
  /**
   * Đọc file ảnh truyện khi content script bị CORS chặn (2026-12-08). Chỉ đọc được ảnh ở origin
   * extension có quyền (tab đang kích hoạt, hoặc user đã cho quyền "đọc ảnh mọi trang").
   */
  'bg:fetchImage': { request: { url: string }; response: { dataUrl: string } };

  'content:ping': { request: undefined; response: { ready: true } };
  'content:show': { request: undefined; response: undefined };
  /** Background → MỌI trang extension (runtime.sendMessage): trình xem PDF của tab `tabId` mở lại panel. */
  'content:showViewerPanel': { request: { tabId: number }; response: undefined };
  /** Popup hỏi thẳng content script (không cần qua background — không có network call). */
  'content:getImageStats': { request: undefined; response: PageImageStats };
}

export type MessageType = keyof ProtocolMap;
export type BackgroundMessageType = Extract<MessageType, `bg:${string}`>;
export type ContentMessageType = Extract<MessageType, `content:${string}`>;

export type RequestOf<K extends MessageType> = ProtocolMap[K]['request'];
export type ResponseOf<K extends MessageType> = ProtocolMap[K]['response'];
