---
title: MangaLens backend
emoji: 📖
colorFrom: indigo
colorTo: pink
sdk: docker
app_port: 7860
pinned: false
short_description: OCR + translation backend for the MangaLens AI extension
---

# MangaLens backend

Private backend for the [MangaLens AI](https://github.com/VihKag/mangalens-ai) Chrome extension:
PaddleOCR (CPU) + OpenCV inpainting + translation through Groq, then Gemini as a fallback.

Every API call needs the secret header `X-MangaLens-Token`. Only `/`, `/health` and `/docs` are public.

## Space secrets (Settings → Variables and secrets)

| Secret | Value |
|---|---|
| `MANGALENS_ACCESS_TOKEN` | Random string, at least 16 characters. Enter the same value in the extension's settings. |
| `GROQ_API_KEY` | Groq free-tier key (`gsk_...`) |
| `GEMINI_API_KEY` | Google AI Studio free-tier key (`AIza...`) |

The container refuses to start without `MANGALENS_ACCESS_TOKEN`.
