# Seedance Animation Studio

A local web app for composing multi-scene animations and generating each scene as a video via the **Seedance 2.0 Fast** model on Replicate.

---

## ⚠️ Token security

If you ever pasted your Replicate API token in a chat or committed it to git, **rotate it immediately** at:
<https://replicate.com/account/api-tokens>

---

## Setup

### 1 · Create a virtual environment

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 2 · Install dependencies

```powershell
pip install -r requirements.txt
```

### 3 · Configure your API token

Copy the example env file and fill in your token:

```powershell
Copy-Item .env.example .env
```

Edit `.env`:

```
REPLICATE_API_TOKEN=your_key_here
```

> `.env` is gitignored — never commit it.

---

## Run

```powershell
uvicorn app.main:app --reload
```

Open <http://localhost:8000> in your browser.

---

## Usage

1. **Animation name** — give your project a name.
2. **Generation settings** — adjust duration (1-15 s), resolution, aspect ratio, audio, and optional seed.
3. **Scenes** — add one or more scenes. Each scene has:
   - **Name** — used as the filename for the saved video.
   - **Description / Prompt** — what Seedance generates for this scene.
   - **Reference images** (optional, up to 9 JPEG/PNG, max 10 MB each) — for character/style/composition consistency. The prompt can reference them as `[Image1]`, `[Image2]`, etc.
4. **Preview payload** — inspect the exact JSON that will be sent to Replicate without spending credits.
5. **Generate all scenes** — submits one API call per scene sequentially. Each result streams back a video preview and download link.

Generated videos are saved to:

```
created animations/<animation-name>/<NN>_<scene-name>.mp4
```

---

## Project layout

```
.
├── app/
│   ├── main.py            # FastAPI app + routes
│   ├── models.py          # Pydantic schemas
│   ├── replicate_client.py# Replicate API wrapper
│   └── downloader.py      # Async video downloader
├── templates/
│   └── index.html         # UI (Jinja2 + vanilla JS)
├── static/
│   ├── app.js             # Frontend logic
│   └── style.css          # Styling
├── created animations/    # Downloaded MP4s (gitignored)
├── tmp/uploads/           # Temp image storage (gitignored)
├── requirements.txt
├── .env.example
└── .gitignore
```

---

## Notes

- The server binds to `127.0.0.1` only (local machine).
- Re-running generation for the same scene+animation won't overwrite an existing file (skip-if-exists guard).
- Video stitching (ffmpeg), persistent project save/load, and cloud deploy are out of scope.
