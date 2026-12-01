"""
Cấu hình backend, đọc từ biến môi trường (có giá trị mặc định an toàn).

    MANGALENS_HOST   mặc định 127.0.0.1  — CHỈ nghe trên máy này, máy khác trong mạng không gọi được
    MANGALENS_PORT   mặc định 8000       — khớp với URL mặc định trong Options của extension

Không dùng thư viện cấu hình (pydantic-settings…) vì mới có 2 giá trị.
API key cho LLM (Phase 5) sẽ đọc từ file .env — KHÔNG commit file đó.
"""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    host: str
    port: int


def load_settings() -> Settings:
    return Settings(
        host=os.environ.get("MANGALENS_HOST", "127.0.0.1"),
        port=int(os.environ.get("MANGALENS_PORT", "8000")),
    )
