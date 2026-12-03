# MangaLens AI

A Chrome extension that translates the text inside manga, manhwa, manhua and comic images right on the page.
Select a region (or translate every image on screen in one click), and MangaLens runs OCR, translates the text with a free
LLM, erases the original lettering and draws the translation inside each speech bubble — like a scanlation.

- **Source languages:** Japanese (including vertical text), Korean, Chinese (simplified & traditional), English.
- **Target languages:** Vietnamese (default), English, Japanese, Korean, Simplified Chinese.
- **PDF support:** PDFs open in MangaLens' own pdf.js viewer, so every page can be translated like an image.
- **UI language:** Vietnamese (button names below are quoted as they appear).
- **Free LLMs only:** Groq first, Google Gemini as fallback. API keys stay on your machine in the backend.

> Status: actively developed (Phase 9). Detailed progress and design decisions (in Vietnamese):
> [docs/PROGRESS.md](docs/PROGRESS.md).

## Features

| Feature | Details |
|---|---|
| Region translation | Drag a box over any image on a page (`Alt+Shift+L` to activate). |
| Translate visible images | **"🖼 Dịch ảnh đang thấy"**: one click detects the images currently on screen and translates them. |
| Display modes | **In image** (default): erase the original text (OpenCV inpainting) and fill each bubble with the translation, font auto-fitted. **Popup**: show the translation in a floating box, image untouched. |
| Translation styles | Natural, casual, formal, literal (for language learners), manga/anime tone. |
| Glossary | Fix how names and terms are translated, so characters stay consistent across chapters. |
| Cache | Translations are cached per image and language pair; re-opening a page costs no quota. |
| PDF viewer | Activate MangaLens on a PDF tab, or use **"📄 Mở file PDF"** (Open PDF file) in the popup (pick or drag & drop a file). |

## Architecture

```
Popup / Options (React) ──message──► Background service worker ──HTTP──► Python backend (FastAPI)
                                         │  ▲                              127.0.0.1:8000
                                  message│  │message                       PaddleOCR + OpenCV inpaint
                                         ▼  │                              + Groq → Gemini
                                Content script (Shadow DOM UI on the comic page)
```

| Folder | Contents |
|---|---|
| [`extension/`](extension/) | Chrome extension (Manifest V3): WXT, React 19, TypeScript (strict), Tailwind CSS v4, Zustand, Vitest, pdf.js. |
| [`backend/`](backend/) | Local FastAPI server: PaddleOCR 3.7 (`/ocr`), LLM translation (`/translate`), text removal + bubble detection (`/inpaint`). |
| [`test-pages/`](test-pages/) | Self-made HTML pages and images for manual testing (`python test-pages/serve.py`, port 5500). |
| [`docs/`](docs/) | Progress log and test checklist. |

## Getting started

### 1. Backend (Python 3.12)

PaddlePaddle does not support Python 3.14 yet — use **Python 3.12**.

```powershell
cd backend
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
copy .env.example .env      # then fill in GROQ_API_KEY and/or GEMINI_API_KEY
.venv\Scripts\python -m app # http://127.0.0.1:8000  (use --port 8010 if 8000 is taken)
```

- Free API keys: [Groq](https://console.groq.com/keys) and [Google AI Studio](https://aistudio.google.com/apikey).
- Check it is running: http://127.0.0.1:8000/health — interactive API docs: http://127.0.0.1:8000/docs
- The first time each language is used, PaddleOCR downloads its models (~230 MB in total) to
  `%USERPROFILE%\.paddlex\official_models`.

### 2. Extension (Node 20+, Chrome 116+)

```powershell
cd extension
npm install
npm run build
```

Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `extension/.output/chrome-mv3`.

Shortcuts: `Alt+Shift+M` opens the popup · `Alt+Shift+L` activates MangaLens on the current tab.
If you run the backend on another port, update **Backend URL** in the extension's ⚙ Settings.
For local PDF files (`file://`), enable **Allow access to file URLs** in the extension's details page.

## Development

| Command | Where | What it does |
|---|---|---|
| `npm run dev` | `extension/` | Dev server + Chrome with the extension loaded, hot reload |
| `npm run check` | `extension/` | Type check + unit tests + production build (run before every commit) |
| `npm run zip` | `extension/` | Package a `.zip` for the Chrome Web Store |
| `.venv\Scripts\python -m pytest` | `backend/` | Backend tests (OCR, translation, inpainting, API security) |

Commits follow [Conventional Commits](https://www.conventionalcommits.org/).

## Privacy & security

**Extension permissions**

| Permission | Why |
|---|---|
| `activeTab` | Temporary access to the current tab, granted only when you click the icon or press a shortcut |
| `scripting` | Inject the content script when you activate MangaLens |
| `storage` | Save settings, glossary and translation cache |
| `http://127.0.0.1/*` | Call the backend running on your own machine |

The extension does not read any page until you activate it, and it never stores LLM API keys — those live only in
`backend/.env`, which is git-ignored.

**Backend protection** (see [`backend/app/security.py`](backend/app/security.py))

| Layer | Blocks |
|---|---|
| Listens on `127.0.0.1` only | Other machines on your network |
| Required header `X-MangaLens-Client: extension` (except `/health`, `/docs`) | Random web pages calling the API (blocked by the browser's CORS preflight) |
| No CORS headers returned | Web pages reading responses |
| `TrustedHostMiddleware` (Host must be `127.0.0.1` / `localhost`) | DNS rebinding attacks |
