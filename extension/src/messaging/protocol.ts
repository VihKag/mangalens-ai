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
  /** Lý do offline. */
  error?: string;
}

export interface ActivateTabResult {
  /** 'injected': vừa inject content script; 'shown': script đã có sẵn, chỉ hiện lại UI. */
  action: 'injected' | 'shown';
}

export interface ProtocolMap {
  'bg:healthCheck': { request: undefined; response: HealthCheckResult };
  'bg:activateTab': { request: { tabId: number }; response: ActivateTabResult };

  'content:ping': { request: undefined; response: { ready: true } };
  'content:show': { request: undefined; response: undefined };
}

export type MessageType = keyof ProtocolMap;
export type BackgroundMessageType = Extract<MessageType, `bg:${string}`>;
export type ContentMessageType = Extract<MessageType, `content:${string}`>;

export type RequestOf<K extends MessageType> = ProtocolMap[K]['request'];
export type ResponseOf<K extends MessageType> = ProtocolMap[K]['response'];
