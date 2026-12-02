"""
Điều phối việc dịch (Phase 5.1–5.2): dựng prompt → gọi provider → đọc JSON → kiểm tra.

- Thử lần lượt các provider (Groq → Gemini). Lỗi "retryable" (hết quota, quá tải, mạng)
  → chuyển provider kế tiếp. Lỗi khác (key sai…) → cũng chuyển, nhưng ghi lý do.
- Model trả JSON hỏng / thiếu id → hỏi lại MỘT lần với cùng provider (LLM đôi khi lỡ tay).
"""

import json
import re
import time

from app.translate.prompts import build_system_prompt, build_user_prompt
from app.translate.providers import LlmProvider, ProviderError
from app.translate.types import TranslatedItem, TranslateJob, TranslateOutcome


class TranslateError(Exception):
    pass


class NoProviderError(TranslateError):
    pass


def parse_translations(raw: str, expected_ids: list[str]) -> list[TranslatedItem]:
    """
    Đọc JSON model trả về. Chịu được: bọc trong ```json … ```, có chữ thừa trước/sau.
    Ném ValueError nếu không đọc được hoặc thiếu id.
    """
    text = raw.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("không thấy JSON")
    data = json.loads(text[start : end + 1])
    items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(items, list):
        raise ValueError('thiếu "items"')

    by_id: dict[str, str] = {}
    for item in items:
        if isinstance(item, dict) and "id" in item and isinstance(item.get("translation"), str):
            by_id[str(item["id"])] = item["translation"].strip()
    missing = [item_id for item_id in expected_ids if item_id not in by_id]
    if missing:
        raise ValueError(f"thiếu bản dịch cho id {missing}")
    return [TranslatedItem(id=item_id, translation=by_id[item_id]) for item_id in expected_ids]


class Translator:
    def __init__(self, providers: list[LlmProvider]) -> None:
        self.providers = providers

    def translate(self, job: TranslateJob) -> TranslateOutcome:
        if not self.providers:
            raise NoProviderError(
                "Chưa cấu hình LLM: tạo file backend/.env (xem .env.example) với GROQ_API_KEY hoặc GEMINI_API_KEY, rồi bật lại backend."
            )
        system, user = build_system_prompt(job), build_user_prompt(job)
        expected_ids = [item.id for item in job.items]
        failures: list[str] = []

        for provider in self.providers:
            started = time.perf_counter()
            for attempt in (1, 2):  # lần 2 chỉ khi JSON hỏng
                try:
                    raw = provider.complete_json(system, user)
                    items = parse_translations(raw, expected_ids)
                    return TranslateOutcome(
                        items=items,
                        provider=provider.name,
                        model=provider.model,
                        elapsed_ms=(time.perf_counter() - started) * 1000,
                    )
                except ProviderError as err:
                    failures.append(f"{provider.name}: {err}")
                    break  # sang provider kế tiếp
                except (ValueError, json.JSONDecodeError) as err:
                    failures.append(f"{provider.name} lần {attempt}: JSON không hợp lệ ({err})")
                    continue
        raise TranslateError("Tất cả provider đều lỗi — " + " | ".join(failures))
