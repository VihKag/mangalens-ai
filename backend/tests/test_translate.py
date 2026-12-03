"""Test dịch: đọc JSON, chuyển provider dự phòng, prompt, API — dùng provider GIẢ (không gọi LLM thật)."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.security import CLIENT_HEADER, CLIENT_HEADER_VALUE
from app.translate.prompts import build_system_prompt, build_user_prompt
from app.translate.providers import ProviderError
from app.translate.service import NoProviderError, TranslateError, Translator, parse_translations
from app.translate.types import GlossaryEntry, SourceItem, TranslateJob

JOB = TranslateJob(
    lang="ja",
    style="manga",
    items=[SourceItem("r-1", "おはよう！"), SourceItem("r-2", "元気？")],
    glossary=[GlossaryEntry("ナルト", "Naruto", "nhân vật chính")],
    context=["昨日はありがとう"],
)
GOOD = '{"items": [{"id": "r-1", "translation": "Chào buổi sáng!"}, {"id": "r-2", "translation": "Khỏe không?"}]}'


class FakeProvider:
    def __init__(self, name: str, replies: list[str | Exception]) -> None:
        self.name = name
        self.model = f"{name}-model"
        self.replies = list(replies)
        self.calls = 0

    def complete_json(self, system: str, user: str) -> str:
        self.calls += 1
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


# ---------------------------------------------------------------- parse_translations


def test_parse_plain_json() -> None:
    items = parse_translations(GOOD, ["r-1", "r-2"])
    assert [(i.id, i.translation) for i in items] == [("r-1", "Chào buổi sáng!"), ("r-2", "Khỏe không?")]


def test_parse_tolerates_code_fence_and_extra_text() -> None:
    raw = "Đây là kết quả:\n```json\n" + GOOD + "\n```\nHết."
    assert len(parse_translations(raw, ["r-1", "r-2"])) == 2


def test_parse_missing_id_raises() -> None:
    with pytest.raises(ValueError, match="r-2"):
        parse_translations('{"items": [{"id": "r-1", "translation": "x"}]}', ["r-1", "r-2"])


# ---------------------------------------------------------------- Translator


def test_falls_back_to_next_provider_on_rate_limit() -> None:
    groq = FakeProvider("groq", [ProviderError("HTTP 429", retryable=True)])
    gemini = FakeProvider("gemini", [GOOD])
    outcome = Translator([groq, gemini]).translate(JOB)
    assert outcome.provider == "gemini"
    assert outcome.items[0].translation == "Chào buổi sáng!"


def test_retries_same_provider_once_on_bad_json() -> None:
    groq = FakeProvider("groq", ["not json at all", GOOD])
    outcome = Translator([groq]).translate(JOB)
    assert outcome.provider == "groq"
    assert groq.calls == 2


def test_all_providers_fail() -> None:
    groq = FakeProvider("groq", [ProviderError("HTTP 401: invalid key", retryable=False)])
    with pytest.raises(TranslateError, match="401"):
        Translator([groq]).translate(JOB)


def test_no_provider_configured() -> None:
    with pytest.raises(NoProviderError, match="GROQ_API_KEY"):
        Translator([]).translate(JOB)


# ---------------------------------------------------------------- prompts


def test_prompts_include_style_glossary_and_context() -> None:
    system = build_system_prompt(JOB)
    assert "tiếng Nhật" in system
    assert "ナルト → Naruto (nhân vật chính)" in system
    assert "tao–mày" in system  # hướng dẫn phong cách manga
    user = build_user_prompt(JOB)
    assert '"id": "r-1"' in user and "おはよう！" in user
    assert "context_before" in user and "昨日はありがとう" in user


# ---------------------------------------------------------------- API


def client_with(translator: Translator) -> TestClient:
    class NoOcr:
        name = "none"

        def recognize(self, image, lang):  # type: ignore[no-untyped-def]
            raise AssertionError

    return TestClient(create_app(ocr_engine=NoOcr(), translator=translator), base_url="http://127.0.0.1:8000")


def post(client: TestClient, body: dict) -> object:  # type: ignore[type-arg]
    return client.post("/translate", json=body, headers={CLIENT_HEADER: CLIENT_HEADER_VALUE})


def test_api_translates_and_keeps_order_with_empty_items() -> None:
    provider = FakeProvider("groq", ['{"items": [{"id": "r-2", "translation": "Khỏe không?"}]}'])
    response = post(
        client_with(Translator([provider])),
        {"lang": "ja", "style": "natural", "items": [{"id": "r-1", "text": "   "}, {"id": "r-2", "text": "元気？"}]},
    )
    assert response.status_code == 200  # type: ignore[attr-defined]
    body = response.json()  # type: ignore[attr-defined]
    assert body["items"] == [{"id": "r-1", "translation": ""}, {"id": "r-2", "translation": "Khỏe không?"}]
    assert body["provider"] == "groq" and "elapsedMs" in body


def test_api_503_without_api_key() -> None:
    response = post(client_with(Translator([])), {"lang": "ko", "items": [{"id": "a", "text": "안녕"}]})
    assert response.status_code == 503  # type: ignore[attr-defined]
    assert "GROQ_API_KEY" in response.json()["detail"]  # type: ignore[attr-defined]


def test_api_validates_input() -> None:
    client = client_with(Translator([]))
    assert post(client, {"lang": "fr", "items": [{"id": "a", "text": "x"}]}).status_code == 422  # type: ignore[attr-defined]
    too_many = [{"id": str(i), "text": "x"} for i in range(51)]
    assert post(client, {"lang": "ja", "items": too_many}).status_code == 422  # type: ignore[attr-defined]


def test_health_lists_configured_translators() -> None:
    provider = FakeProvider("groq", [])
    body = client_with(Translator([provider])).get("/health").json()
    assert body["translators"] == ["groq"]


# ---------------------------------------------------------------- ngôn ngữ đích (2026-12-03)


def test_prompt_for_other_target_is_english_without_vietnamese_rules() -> None:
    job = TranslateJob(lang="ko", style="manga", items=[SourceItem("a", "안녕")], context=["뭐야"], target="en")
    system = build_system_prompt(job)
    assert "from Korean into English" in system
    assert "tao–mày" not in system and "tiếng Việt" not in system
    user = build_user_prompt(job)
    assert user.startswith("Translate the items") and "context_before" in user and "안녕" in user


def test_prompt_for_chinese_target_asks_simplified() -> None:
    job = TranslateJob(lang="en", style="natural", items=[SourceItem("a", "Hi")], target="zh")
    assert "from English into Chinese (Simplified Chinese)" in build_system_prompt(job)


def test_api_passes_target_lang_and_rejects_same_language() -> None:
    seen: list[str] = []

    class Recorder(FakeProvider):
        def complete_json(self, system: str, user: str) -> str:
            seen.append(system)
            return super().complete_json(system, user)

    client = client_with(Translator([Recorder("groq", ['{"items": [{"id": "a", "translation": "Hello"}]}'])]))
    response = post(client, {"lang": "ja", "targetLang": "en", "items": [{"id": "a", "text": "やあ"}]})
    assert response.status_code == 200  # type: ignore[attr-defined]
    assert "into English" in seen[0]
    assert post(client, {"lang": "en", "targetLang": "en", "items": [{"id": "a", "text": "Hi"}]}).status_code == 422  # type: ignore[attr-defined]
    assert post(client, {"lang": "ja", "targetLang": "fr", "items": [{"id": "a", "text": "x"}]}).status_code == 422  # type: ignore[attr-defined]
