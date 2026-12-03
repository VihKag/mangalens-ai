"""
Prompt dịch truyện (Phase 5.2).

Nguyên tắc:
- Gửi NHIỀU bong bóng trong MỘT lần gọi (theo thứ tự đọc) → AI thấy mạch hội thoại,
  xưng hô nhất quán, và tốn ít lượt gọi (free tier giới hạn số request/phút).
- Bắt AI trả về JSON có `id` → ghép kết quả đúng vùng, không phụ thuộc thứ tự.
- Chữ OCR có thể sai vài ký tự → nhắc AI đoán theo ngữ cảnh thay vì dịch máy móc.
- Đích tiếng Việt: prompt tiếng Việt (đã thử thật, Phase 5–9). Đích khác (2026-12-03): prompt
  tiếng Anh — model hiểu tốt nhất, và không lẫn hướng dẫn xưng hô kiểu Việt vào bản dịch.
"""

import json

from app.translate.types import Style, TargetLang, TranslateJob

LANG_NAMES = {"ja": "tiếng Nhật", "ko": "tiếng Hàn", "zh": "tiếng Trung", "en": "tiếng Anh"}
LANG_NAMES_EN: dict[str, str] = {
    "ja": "Japanese",
    "ko": "Korean",
    "zh": "Chinese",
    "en": "English",
    "vi": "Vietnamese",
}
# Chữ Trung đích: giản thể (đa số người đọc manhua trên web).
TARGET_NOTES: dict[TargetLang, str] = {"zh": " (Simplified Chinese)"}

STYLE_GUIDE: dict[Style, str] = {
    "natural": "Tự nhiên, trôi chảy như người Việt nói; giữ đúng nghĩa và cảm xúc.",
    "casual": "Thân mật, đời thường, dùng khẩu ngữ (ừ, nhé, đấy, cơ mà…) khi hợp cảnh.",
    "formal": "Lịch sự, trang trọng, hạn chế tiếng lóng.",
    "literal": "Sát nghĩa từng câu (phục vụ người học ngôn ngữ), nhưng vẫn đúng ngữ pháp tiếng Việt.",
    "manga": "Giọng truyện tranh/anime: giữ sắc thái nhân vật, cảm thán, xưng hô đặc trưng (tao–mày, cậu–tớ, ta–ngươi…) theo quan hệ nhân vật.",
}


STYLE_GUIDE_EN: dict[Style, str] = {
    "natural": "Natural and fluent, like native speech; keep the meaning and emotion.",
    "casual": "Casual, everyday spoken language and slang where it fits the scene.",
    "formal": "Polite and formal; avoid slang.",
    "literal": "Close to the original sentence by sentence (for language learners), but grammatical.",
    "manga": "Comic/anime voice: keep each character's tone, exclamations and way of addressing others.",
}


def build_system_prompt(job: TranslateJob) -> str:
    if job.target != "vi":
        return _system_prompt_other(job)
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


def _system_prompt_other(job: TranslateJob) -> str:
    source = LANG_NAMES_EN.get(job.lang, job.lang)
    target = LANG_NAMES_EN[job.target] + TARGET_NOTES.get(job.target, "")
    lines = [
        f"You are a professional comic translator, translating from {source} into {target}.",
        f"Style: {STYLE_GUIDE_EN[job.style]}",
        "Rules:",
        "- Each item is the text of ONE speech bubble, in reading order. Translate the group as one continuous dialogue.",
        "- The text comes from OCR and may contain a few wrong characters: infer from context, do not translate garbage.",
        "- Keep pronouns and forms of address consistent across items.",
        f"- Keep emotional punctuation (!, ?, …). Translate sound effects into natural {LANG_NAMES_EN[job.target]} sound effects.",
        f"- Vertical / multi-line text in one item: merge into one natural {LANG_NAMES_EN[job.target]} sentence.",
        f"- Write every translation in {target} only.",
        '- Reply with ONLY JSON shaped {"items": [{"id": "...", "translation": "..."}]}, every id present, nothing else.',
    ]
    if job.glossary:
        lines.append("Mandatory glossary (always translate exactly like this):")
        for entry in job.glossary:
            note = f" ({entry.note})" if entry.note else ""
            lines.append(f"- {entry.source} → {entry.target}{note}")
    return "\n".join(lines)


def build_user_prompt(job: TranslateJob) -> str:
    if job.target != "vi":
        payload_other: dict[str, object] = {"items": [{"id": item.id, "text": item.text} for item in job.items]}
        if job.context:
            payload_other["context_before"] = job.context
        hint_other = 'Translate the items in "items"' + (
            ' ("context_before" holds the lines spoken just before, for reference only, do not translate)'
            if job.context
            else ""
        )
        return hint_other + ":\n" + json.dumps(payload_other, ensure_ascii=False)
    payload: dict[str, object] = {"items": [{"id": item.id, "text": item.text} for item in job.items]}
    if job.context:
        payload["context_before"] = job.context  # chỉ để hiểu ngữ cảnh, KHÔNG dịch
    hint = "Dịch các mục trong \"items\"" + (
        ' (\"context_before\" là các câu thoại ngay trước đó, chỉ để tham khảo, không dịch)' if job.context else ""
    )
    return hint + ":\n" + json.dumps(payload, ensure_ascii=False)
