/**
 * Lớp messaging có kiểu (typed) bọc quanh chrome.runtime / chrome.tabs messaging.
 *
 * Vì sao cần lớp này?
 *  1. chrome.runtime.sendMessage nhận/trả `any` → dễ gửi sai tên, sai dữ liệu.
 *  2. Lỗi throw trong listener KHÔNG truyền về người gửi — người gửi chỉ nhận
 *     `undefined`. Ta gói kết quả thành { ok, data } | { ok, error } để
 *     lỗi ở background hiện được lên popup.
 *
 * Luồng:
 *   sendToBackground('bg:x', payload)
 *     → runtime.sendMessage({ __mangalens: 1, type, payload })
 *     → listener của registerHandlers ở background chạy handler
 *     → sendResponse({ ok: true, data }) → Promise ở người gửi resolve(data)
 */
import { browser, type Browser } from 'wxt/browser';

import type {
  BackgroundMessageType,
  ContentMessageType,
  MessageType,
  RequestOf,
  ResponseOf,
} from './protocol';

/** Gói tin gửi đi. `__mangalens` để phân biệt với message của thư viện khác. */
interface Envelope<K extends MessageType = MessageType> {
  __mangalens: 1;
  type: K;
  payload: RequestOf<K>;
}

/** Gói tin trả về. */
type MessageResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Message không cần payload → gọi send('x') thay vì send('x', undefined). */
type PayloadArgs<K extends MessageType> = RequestOf<K> extends undefined ? [] : [payload: RequestOf<K>];

function isEnvelope(value: unknown): value is Envelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { __mangalens?: unknown }).__mangalens === 1 &&
    typeof (value as { type?: unknown }).type === 'string'
  );
}

function isMessageResult(value: unknown): value is MessageResult<unknown> {
  return typeof value === 'object' && value !== null && typeof (value as { ok?: unknown }).ok === 'boolean';
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function unwrap<T>(type: MessageType, result: unknown): T {
  if (!isMessageResult(result)) {
    // Không ai xử lý message này (sai context, hoặc quên đăng ký handler).
    throw new Error(`Không có phản hồi cho message "${type}".`);
  }
  if (!result.ok) throw new Error(result.error);
  return result.data as T;
}

/** Popup / options / content → background. */
type LocalHandler = (payload: unknown) => Promise<unknown>;
const localHandlers = new Map<BackgroundMessageType, LocalHandler>();

/**
 * Trang của extension (trình xem PDF) tự xử lý một message `bg:*` ngay tại chỗ thay vì gửi background —
 * vd. bg:captureRegions cắt thẳng từ ảnh trang PDF thay vì chụp màn hình. Trả về hàm gỡ.
 */
export function overrideBackgroundHandler<K extends BackgroundMessageType>(
  type: K,
  handler: (payload: RequestOf<K>) => Promise<ResponseOf<K>>,
): () => void {
  localHandlers.set(type, handler as LocalHandler);
  return () => localHandlers.delete(type);
}

export async function sendToBackground<K extends BackgroundMessageType>(
  type: K,
  ...args: PayloadArgs<K>
): Promise<ResponseOf<K>> {
  const local = localHandlers.get(type);
  if (local !== undefined) return (await local(args[0])) as ResponseOf<K>;
  const envelope: Envelope<K> = { __mangalens: 1, type, payload: args[0] as RequestOf<K> };
  const result: unknown = await browser.runtime.sendMessage(envelope);
  return unwrap<ResponseOf<K>>(type, result);
}

/** Background → mọi trang của extension đang mở (trình xem PDF…). Không trang nào nghe → reject. */
export async function sendToExtensionPages<K extends ContentMessageType>(
  type: K,
  ...args: PayloadArgs<K>
): Promise<ResponseOf<K>> {
  const envelope: Envelope<K> = { __mangalens: 1, type, payload: args[0] as RequestOf<K> };
  const result: unknown = await browser.runtime.sendMessage(envelope);
  return unwrap<ResponseOf<K>>(type, result);
}

/**
 * Background → content script của một tab.
 * Reject với "Receiving end does not exist" nếu tab chưa có content script.
 */
export async function sendToTab<K extends ContentMessageType>(
  tabId: number,
  type: K,
  ...args: PayloadArgs<K>
): Promise<ResponseOf<K>> {
  const envelope: Envelope<K> = { __mangalens: 1, type, payload: args[0] as RequestOf<K> };
  const result: unknown = await browser.tabs.sendMessage(tabId, envelope);
  return unwrap<ResponseOf<K>>(type, result);
}

export type MessageHandlers<K extends MessageType> = {
  [P in K]: (
    payload: RequestOf<P>,
    sender: Browser.runtime.MessageSender,
  ) => ResponseOf<P> | Promise<ResponseOf<P>>;
};

/**
 * Đăng ký handler cho một nhóm message. Trả về hàm huỷ đăng ký.
 *
 * Message không có trong `handlers` → bỏ qua (return false) để context khác
 * có cơ hội trả lời. Có handler → return true: báo Chrome "giữ kênh mở,
 * tôi sẽ gọi sendResponse sau" (bắt buộc khi xử lý bất đồng bộ).
 */
export function registerHandlers<K extends MessageType>(handlers: MessageHandlers<K>): () => void {
  const table = handlers as unknown as Partial<
    Record<MessageType, (payload: unknown, sender: Browser.runtime.MessageSender) => unknown>
  >;

  const listener = (
    message: unknown,
    sender: Browser.runtime.MessageSender,
    sendResponse: (response: MessageResult<unknown>) => void,
  ): boolean => {
    if (!isEnvelope(message)) return false;
    const handler = table[message.type];
    if (!handler) return false;

    Promise.resolve()
      .then(() => handler(message.payload, sender))
      .then(
        (data) => sendResponse({ ok: true, data }),
        (err: unknown) => sendResponse({ ok: false, error: toErrorMessage(err) }),
      );
    return true;
  };

  browser.runtime.onMessage.addListener(listener);
  return () => browser.runtime.onMessage.removeListener(listener);
}
