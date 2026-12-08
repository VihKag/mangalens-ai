"""Backend chạy trên cloud (Hugging Face Space): Host mở ra ngoài + token bí mật X-MangaLens-Token."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import create_app
from app.security import (
    CLIENT_HEADER,
    CLIENT_HEADER_VALUE,
    TOKEN_HEADER,
    SecuritySettings,
    load_security_settings,
    validate_security_settings,
)
from app.translate.service import Translator

TOKEN = "s3cret-token-0123456789"
CLOUD_URL = "https://vika-mangalens.hf.space"


class NoOcrEngine:
    name = "none"

    def recognize(self, image, lang):  # type: ignore[no-untyped-def]
        raise AssertionError("không được gọi OCR trong test này")


def cloud_client() -> TestClient:
    security = SecuritySettings(allowed_hosts=("vika-mangalens.hf.space",), access_token=TOKEN)
    app: FastAPI = create_app(ocr_engine=NoOcrEngine(), translator=Translator([]), security=security)

    @app.post("/_test/protected")
    def protected() -> dict[str, bool]:
        return {"ok": True}

    return TestClient(app, base_url=CLOUD_URL)


def headers(token: str | None) -> dict[str, str]:
    result = {CLIENT_HEADER: CLIENT_HEADER_VALUE}
    if token is not None:
        result[TOKEN_HEADER] = token
    return result


def test_cloud_rejects_missing_or_wrong_token() -> None:
    client = cloud_client()
    assert client.post("/_test/protected", headers=headers(None)).status_code == 401
    assert client.post("/_test/protected", headers=headers("wrong-token-0123456789")).status_code == 401


def test_cloud_accepts_right_token() -> None:
    response = cloud_client().post("/_test/protected", headers=headers(TOKEN))
    assert response.status_code == 200


def test_cloud_still_requires_client_header() -> None:
    response = cloud_client().post("/_test/protected", headers={TOKEN_HEADER: TOKEN})
    assert response.status_code == 403


def test_health_reports_token_status() -> None:
    client = cloud_client()
    assert client.get("/health").json()["auth"] == "invalid"
    assert client.get("/health", headers={TOKEN_HEADER: TOKEN}).json()["auth"] == "ok"
    assert client.get("/").status_code == 200


def test_local_backend_needs_no_token() -> None:
    app = create_app(ocr_engine=NoOcrEngine(), translator=Translator([]), security=SecuritySettings())
    body = TestClient(app, base_url="http://127.0.0.1:8000").get("/health").json()
    assert body["auth"] == "not-required"


def test_public_hosts_without_token_refuse_to_start() -> None:
    with pytest.raises(RuntimeError):
        validate_security_settings(SecuritySettings(allowed_hosts=("*",)))
    with pytest.raises(RuntimeError):
        validate_security_settings(SecuritySettings(allowed_hosts=("*",), access_token="short"))


def test_settings_from_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("MANGALENS_ALLOWED_HOSTS", raising=False)
    monkeypatch.delenv("MANGALENS_ACCESS_TOKEN", raising=False)
    assert load_security_settings() == SecuritySettings()

    monkeypatch.setenv("MANGALENS_ALLOWED_HOSTS", "a.hf.space, b.hf.space")
    monkeypatch.setenv("MANGALENS_ACCESS_TOKEN", TOKEN)
    assert load_security_settings() == SecuritySettings(allowed_hosts=("a.hf.space", "b.hf.space"), access_token=TOKEN)
