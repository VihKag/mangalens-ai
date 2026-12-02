"""
Provider LLM miễn phí (Phase 5.1): Groq (chính), Gemini (dự phòng). KHÔNG có DeepSeek (trả phí).

Gọi HTTP bằng urllib của thư viện chuẩn (không thêm dependency). `truststore` đã được
kích hoạt ở app/ocr/paddle_engine.py và app/main.py → HTTPS dùng kho chứng chỉ Windows (Avast).
"""

import json
import os
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any, Protocol


class ProviderError(Exception):
    """Lỗi từ provider. `retryable` = nên thử provider khác (hết quota, quá tải, mạng)."""

    def __init__(self, message: str, *, retryable: bool) -> None:
        super().__init__(message)
        self.retryable = retryable


class LlmProvider(Protocol):
    name: str
    model: str

    def complete_json(self, system: str, user: str) -> str:
        """Trả về CHUỖI JSON do model sinh ra (chưa parse)."""
        ...


def _post_json(url: str, body: dict[str, Any], headers: dict[str, str], timeout: float) -> dict[str, Any]:
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": "mangalens-backend", **headers},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            result: dict[str, Any] = json.loads(response.read().decode("utf-8"))
            return result
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="replace")[:300]
        # 429 = hết quota / quá nhanh; 5xx = provider đang lỗi → thử provider khác.
        retryable = err.code == 429 or err.code >= 500
        raise ProviderError(f"HTTP {err.code}: {detail}", retryable=retryable) from err
    except (urllib.error.URLError, TimeoutError) as err:
        raise ProviderError(f"Lỗi mạng: {err}", retryable=True) from err


@dataclass
class GroqProvider:
    api_key: str
    model: str
    timeout: float = 45.0
    name: str = "groq"

    def complete_json(self, system: str, user: str) -> str:
        # API của Groq tương thích OpenAI Chat Completions.
        data = _post_json(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                "model": self.model,
                "temperature": 0.3,
                "response_format": {"type": "json_object"},
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            },
            {"Authorization": f"Bearer {self.api_key}"},
            self.timeout,
        )
        try:
            return str(data["choices"][0]["message"]["content"])
        except (KeyError, IndexError, TypeError) as err:
            raise ProviderError(f"Phản hồi Groq lạ: {str(data)[:200]}", retryable=True) from err


@dataclass
class GeminiProvider:
    api_key: str
    model: str
    timeout: float = 45.0
    name: str = "gemini"

    def complete_json(self, system: str, user: str) -> str:
        data = _post_json(
            f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent",
            {
                "systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": user}]}],
                "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json"},
            },
            {"x-goog-api-key": self.api_key},  # key trong header, không để trên URL
            self.timeout,
        )
        try:
            return str(data["candidates"][0]["content"]["parts"][0]["text"])
        except (KeyError, IndexError, TypeError) as err:
            raise ProviderError(f"Phản hồi Gemini lạ: {str(data)[:200]}", retryable=True) from err


def providers_from_env() -> list[LlmProvider]:
    """Các provider có key trong môi trường, theo thứ tự ưu tiên: Groq → Gemini."""
    timeout = float(os.environ.get("MANGALENS_LLM_TIMEOUT", "45"))
    providers: list[LlmProvider] = []
    if key := os.environ.get("GROQ_API_KEY", "").strip():
        providers.append(GroqProvider(key, os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b"), timeout))
    if key := os.environ.get("GEMINI_API_KEY", "").strip():
        providers.append(GeminiProvider(key, os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"), timeout))
    return providers
