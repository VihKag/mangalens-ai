/**
 * Trạng thái kết nối tới backend Python (Phase 4).
 *  - unknown  : chưa kiểm tra (chưa có messaging — bước 1.8)
 *  - checking : đang gọi GET /health
 *  - online   : backend trả lời OK
 *  - offline  : không kết nối được
 */
export type BackendStatus = 'unknown' | 'checking' | 'online' | 'offline';
