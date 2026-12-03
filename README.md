# PromptForge — Open-Source AI Image Reverse Prompt Generator

PromptForge is an open-source (MIT), zero-login platform for reverse-engineering visual aesthetics from reference images, transferring lighting/style/composition onto a separate subject image, and optimizing prompts across modern AI image generators. Anyone can open the app and generate prompts immediately—no sign-up, login, or authentication required.

## Key Features

- **Dashboard**: Quick drag-and-drop image upload (JPG, JPEG, PNG, WebP), live stats, quick actions, and recent prompt history.
- **Image to Prompt (`/analyze`)**: Upload a reference image to extract a 16-dimension structured visual analysis (separating visible facts, uncertain elements, and artistic interpretation) alongside an editable prompt with Regenerate, Improve, Shorten, Expand, Copy, Save, and TXT export controls.
- **Subject Transformation (`/transform`)**: Flagship two-image synthesis combining **Image A (Style / Reference)** and **Image B (Subject)** across four transformation modes (*Preserve Subject Transfer Style*, *Recreate Reference*, *Replace Subject*, *Creative Transformation*), style strength (*Subtle / Balanced / Strong*), customization fields, and honest reference-image guidance.
- **Universal Platform Prompt Optimizer**: Modular adapter architecture for **OpenAI Image Generation**, **Midjourney**, **Stable Diffusion (SDXL / SD3.5)**, **FLUX (FLUX.1)**, and **Universal / Other** platforms, plus optional direct OpenAI image generation when configured.
- **Prompt Library (`/library`)**: Save, edit, delete, search, filter by category or tag, inspect analysis metadata, and copy prompts.
- **History (`/history`)**: Paginated log of analyses and transformations with detail inspection and deletion.
- **Settings (`/settings`)**: Live backend health check, AI credential status (never exposed in the browser), privacy thumbnail opt-in toggle, and platform capability matrix.

## Architecture

- **Frontend**: Next.js (App Router), TypeScript, Tailwind CSS, Radix/shadcn-style UI, Lucide icons, React Hook Form, Zod, Axios.
- **Backend**: Python 3.12+, FastAPI, `uv`, Pydantic v2, Pillow (magic-byte/content verification & ephemeral processing), SQLAlchemy 2.0, Alembic, OpenAI SDK.
- **Database**: SQLite (`sqlite:///./promptforge.db`) by default, structured via SQLAlchemy + Alembic so PostgreSQL can be enabled via `DATABASE_URL`.
- **No Docker**: Designed to run natively on your local machine.

## Local Setup & Running

### 1. Backend (FastAPI + `uv`)

```bash
cd backend
cp .env.example .env
# Edit backend/.env and add your OPENROUTER_API_KEY=sk-or-v1-... (or OPENAI_API_KEY)
# Default OpenRouter vision model: google/gemma-4-31b-it:free
# Fallback models: nvidia/nemotron-3.5-super-vl:free, google/gemma-4-26b-a4b-it:free

uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

Backend API will be available at `http://localhost:8000` (interactive OpenAPI docs at `http://localhost:8000/docs`).

> **Note on Missing API Keys**: PromptForge never fabricates fake AI analysis results. If `OPENAI_API_KEY` is omitted from `backend/.env`, the UI and API clearly report the missing configuration (`503 API_KEY_MISSING`) and guide you to Settings.

### 2. Frontend (Next.js)

In a second terminal:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Frontend will be available at `http://localhost:3000`.

## Running Tests & Quality Checks

### Backend (`pytest` with mocked AI responses + `ruff`)

```bash
cd backend
uv run pytest -v
uv run ruff check app tests
```

### Frontend (`eslint` + production build)

```bash
cd frontend
npm run lint
npm run build
```

---

## Deploying to Production (Vercel + Railway + PostgreSQL)

### 0. Prepare GitHub Repository
If initializing a single root Git repository to push to GitHub, remove the nested `.git` folders created by `uv init` and `create-next-app` first so Git tracks both `backend/` and `frontend/` directly:

```bash
rm -rf backend/.git frontend/.git
git init
git add .
git commit -m "Initial PromptForge commit"
```

### 1. Deploy Backend + PostgreSQL on Railway
1. Create a new Railway project and add a **PostgreSQL** database service.
2. Add a second service from your GitHub repo and set its **Root Directory** to `backend`.
   - [backend/railway.toml](backend/railway.toml) automatically runs `uv run alembic upgrade head && uv run uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}` and checks `/api/health`.
   - `psycopg[binary]` is included and `postgres://` / `postgresql://` URLs are normalized to `postgresql+psycopg://` automatically.
3. Set these **Backend Environment Variables** in Railway:
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `OPENROUTER_API_KEY=sk-or-v1-...`
   - `OPENAI_BASE_URL=https://openrouter.ai/api/v1`
   - `OPENAI_VISION_MODEL=nvidia/nemotron-3.5-super-vl:free`
   - `OPENROUTER_FALLBACK_MODELS=google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,openrouter/free`
   - `ENABLE_MODEL_FALLBACK=true`
   - `FRONTEND_URL=https://your-vercel-domain.vercel.app`
   - `FRONTEND_ORIGIN_REGEX=https://.*\.vercel\.app` (optional, for Vercel preview URLs)
4. Generate a public Railway domain (e.g. `https://promptforge-api.up.railway.app`).

### 2. Deploy Frontend on Vercel
1. Import the same GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Add the environment variable:
   - `NEXT_PUBLIC_API_URL=https://promptforge-api.up.railway.app` (your Railway backend URL, no trailing slash).
3. Deploy! Once Vercel gives you your production URL, confirm `FRONTEND_URL` on Railway matches it.
