"""
Prompt dịch truyện (Phase 5.2).

Nguyên tắc:
- Gửi NHIỀU bong bóng trong MỘT lần gọi (theo thứ tự đọc) → AI thấy mạch hội thoại,
  xưng hô nhất quán, và tốn ít lượt gọi (free tier giới hạn số request/phút).
- Bắt AI trả về JSON có `id` → ghép kết quả đúng vùng, không phụ thuộc thứ tự.
- Chữ OCR có thể sai vài ký tự → nhắc AI đoán theo ngữ cảnh thay vì dịch máy móc.
"""

import json

from app.translate.types import Style, TranslateJob

LANG_NAMES = {"ja": "tiếng Nhật", "ko": "tiếng Hàn", "zh": "tiếng Trung"}

STYLE_GUIDE: dict[Style, str] = {
    "natural": "Tự nhiên, trôi chảy như người Việt nói; giữ đúng nghĩa và cảm xúc.",
    "casual": "Thân mật, đời thường, dùng khẩu ngữ (ừ, nhé, đấy, cơ mà…) khi hợp cảnh.",
    "formal": "Lịch sự, trang trọng, hạn chế tiếng lóng.",
    "literal": "Sát nghĩa từng câu (phục vụ người học ngôn ngữ), nhưng vẫn đúng ngữ pháp tiếng Việt.",
    "manga": "Giọng truyện tranh/anime: giữ sắc thái nhân vật, cảm thán, xưng hô đặc trưng (tao–mày, cậu–tớ, ta–ngươi…) theo quan hệ nhân vật.",
}


def build_system_prompt(job: TranslateJob) -> str:
    lang = LANG_NAMES.get(job.lang, job.lang)
    lines = [
        f"Bạn là dịch giả truyện tranh chuyên nghiệp, dịch từ {lang} sang tiếng Việt.",
        f"Phong cách: {STYLE_GUIDE[job.style]}",
        "Quy tắc:",
        "- Mỗi mục là chữ trong MỘT bong bóng thoại, theo thứ tự đọc. Dịch cả nhóm như một đoạn hội thoại liền mạch.",
        "- Chữ được nhận dạng bằng OCR nên có thể sai vài ký tự: đoán theo ngữ cảnh, không dịch ký tự rác.",
        "- Chọn đại từ xưng hô tiếng Việt hợp với quan hệ và cảm xúc nhân vật; giữ nhất quán giữa các mục.",
        "- Giữ dấu câu cảm xúc (!, ?, …). Từ tượng thanh dịch sang từ tượng thanh tiếng Việt tương ứng.",
        "- Câu dọc / nhiều dòng trong một mục: gộp thành câu tiếng Việt tự nhiên.",
        '- Trả về DUY NHẤT JSON dạng {"items": [{"id": "...", "translation": "..."}]}, đủ mọi id, không thêm chữ nào khác.',
    ]
    if job.glossary:
        lines.append("Từ điển bắt buộc (luôn dịch đúng như sau):")
        for entry in job.glossary:
            note = f" ({entry.note})" if entry.note else ""
            lines.append(f"- {entry.source} → {entry.target}{note}")
    return "\n".join(lines)


def build_user_prompt(job: TranslateJob) -> str:
    payload: dict[str, object] = {"items": [{"id": item.id, "text": item.text} for item in job.items]}
    if job.context:
        payload["context_before"] = job.context  # chỉ để hiểu ngữ cảnh, KHÔNG dịch
    hint = "Dịch các mục trong \"items\"" + (
        ' (\"context_before\" là các câu thoại ngay trước đó, chỉ để tham khảo, không dịch)' if job.context else ""
    )
    return hint + ":\n" + json.dumps(payload, ensure_ascii=False)
