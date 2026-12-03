"""
POST /translate — dịch chữ của nhiều vùng một lần (Phase 5.1).

Request (JSON camelCase):
  { "lang": "ja", "targetLang": "vi", "style": "manga",      ← targetLang mặc định "vi"
    "items": [{"id": "r-1", "text": "おはよう！"}, …],          ← thứ tự đọc
    "glossary": [{"source": "ナルト", "target": "Naruto", "note": "nhân vật chính"}],
    "context": ["câu thoại trước đó…"] }
Response:
  { "items": [{"id": "r-1", "translation": "Chào buổi sáng!"}], "provider": "groq",
    "model": "openai/gpt-oss-120b", "elapsedMs": 1234.5 }
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from starlette.concurrency import run_in_threadpool

from app.ocr.types import Lang
from app.security import CLIENT_HEADER
from app.translate.service import NoProviderError, TranslateError, Translator
from app.translate.types import GlossaryEntry, SourceItem, Style, TargetLang, TranslateJob

router = APIRouter()


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class ItemIn(CamelModel):
    id: str = Field(min_length=1, max_length=64)
    text: str = Field(max_length=2000)


class GlossaryIn(CamelModel):
    source: str = Field(min_length=1, max_length=200)
    target: str = Field(min_length=1, max_length=200)
    note: str = Field(default="", max_length=200)


class TranslateRequest(CamelModel):
    lang: Lang
    target_lang: TargetLang = "vi"
    style: Style = "natural"
    items: list[ItemIn] = Field(min_length=1, max_length=50)
    glossary: list[GlossaryIn] = Field(default_factory=list, max_length=300)
    context: list[str] = Field(default_factory=list, max_length=20)


class ItemOut(CamelModel):
    id: str
    translation: str


class TranslateResponse(CamelModel):
    items: list[ItemOut]
    provider: str
    model: str
    elapsed_ms: float


def get_translator(request: Request) -> Translator:
    translator: Translator = request.app.state.translator
    return translator


@router.post("/translate", response_model=TranslateResponse, summary="Dịch chữ các vùng sang ngôn ngữ đích (mặc định tiếng Việt)")
async def translate(
    body: TranslateRequest,
    translator: Annotated[Translator, Depends(get_translator)],
    client: Annotated[str, Header(alias=CLIENT_HEADER, description='Luôn là "extension"')],
) -> TranslateResponse:
    if body.lang == body.target_lang:
        raise HTTPException(422, "Ngôn ngữ nguồn và ngôn ngữ đích trùng nhau.")
    job = TranslateJob(
        lang=body.lang,
        target=body.target_lang,
        style=body.style,
        # Vùng không có chữ → không gửi cho AI (tiết kiệm token), trả về chuỗi rỗng.
        items=[SourceItem(id=item.id, text=item.text) for item in body.items if item.text.strip()],
        glossary=[GlossaryEntry(entry.source, entry.target, entry.note) for entry in body.glossary],
        context=body.context,
    )
    empty_ids = [item.id for item in body.items if not item.text.strip()]
    if not job.items:
        return TranslateResponse(items=[ItemOut(id=i, translation="") for i in empty_ids], provider="none", model="", elapsed_ms=0)

    try:
        # Gọi LLM là I/O chặn (urllib) → chạy trong threadpool để server vẫn phục vụ request khác.
        outcome = await run_in_threadpool(translator.translate, job)
    except NoProviderError as err:
        raise HTTPException(503, str(err)) from err
    except TranslateError as err:
        raise HTTPException(502, str(err)) from err

    translated = {item.id: item.translation for item in outcome.items}
    return TranslateResponse(
        items=[ItemOut(id=item.id, translation=translated.get(item.id, "")) for item in body.items],
        provider=outcome.provider,
        model=outcome.model,
        elapsed_ms=round(outcome.elapsed_ms, 1),
    )
