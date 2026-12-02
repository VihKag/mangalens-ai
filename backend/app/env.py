"""
Đọc file backend/.env (KEY=VALUE mỗi dòng) vào os.environ — không cần thư viện python-dotenv.

File .env chứa API key → KHÔNG BAO GIỜ commit (đã có trong .gitignore).
Mẫu: backend/.env.example.
"""

import os
from pathlib import Path

ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


def load_env_file(path: Path = ENV_FILE) -> None:
    """Biến đã có sẵn trong môi trường thì GIỮ NGUYÊN (ưu tiên hơn file)."""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key.strip(), value)
