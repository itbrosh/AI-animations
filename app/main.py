from __future__ import annotations

import json
import uuid
from pathlib import Path

import aiofiles
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from slugify import slugify
from starlette.requests import Request

from app.downloader import download_video
from app.models import (
    Animation,
    GenerateSceneResponse,
    GlobalSettings,
    ScenePayloadPreview,
)
from app.prompt_builder import (
    PROMPT_CATEGORIES,
    compose_prompt,
    extract_duration,
    merge_prompts,
)
from app.replicate_client import run_seedance

_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(_ROOT / ".env")

UPLOAD_DIR = _ROOT / "tmp" / "uploads"
OUTPUT_DIR = _ROOT / "created animations"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Seedance Animation Studio")
app.mount("/static", StaticFiles(directory=str(_ROOT / "static")), name="static")
app.mount("/created", StaticFiles(directory=str(OUTPUT_DIR)), name="created")

templates = Jinja2Templates(directory=str(_ROOT / "templates"))

ALLOWED_MIME = {"image/jpeg", "image/png"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024


def _parse_categories(raw: str) -> dict[str, dict]:
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid categories JSON: {exc}")
    if not isinstance(data, dict):
        raise HTTPException(status_code=422, detail="categories must be a JSON object")
    return data


@app.get("/")
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/api/payload", response_model=list[ScenePayloadPreview])
async def preview_payload(animation: Animation):
    previews = []
    gs = animation.settings
    for i, scene in enumerate(animation.scenes, start=1):
        cats = {k: v.model_dump() for k, v in scene.categories.items()}
        scene_prompt = compose_prompt(cats)
        prompt = merge_prompts(animation.settings.base_prompt, scene_prompt)
        duration = extract_duration(cats, fallback=5)
        included = [
            label
            for key, label in PROMPT_CATEGORIES
            if (cats.get(key) or {}).get("enabled")
            and str((cats.get(key) or {}).get("content") or "").strip()
        ]
        previews.append(
            ScenePayloadPreview(
                scene_index=i,
                scene_name=scene.name,
                prompt=prompt,
                duration=duration,
                resolution=gs.resolution,
                aspect_ratio=gs.aspect_ratio,
                generate_audio=gs.generate_audio,
                seed=gs.seed,
                image_count=0,
                categories_included=included,
            )
        )
    return previews


@app.post("/api/generate-scene", response_model=GenerateSceneResponse)
async def generate_scene(
    animation_name: str = Form(...),
    scene_index: int = Form(...),
    scene_name: str = Form(...),
    scene_categories: str = Form(...),
    base_prompt: str = Form(""),
    resolution: str = Form("720p"),
    aspect_ratio: str = Form("16:9"),
    generate_audio: bool = Form(True),
    seed: str = Form(""),
    images: list[UploadFile] = File(default=[]),
):
    categories_raw = _parse_categories(scene_categories)

    try:
        settings = GlobalSettings(
            resolution=resolution,
            aspect_ratio=aspect_ratio,
            generate_audio=generate_audio,
            seed=int(seed) if seed.strip() else None,
        )
    except Exception as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    scene_prompt = compose_prompt(categories_raw)
    prompt = merge_prompts(base_prompt, scene_prompt)
    if not prompt.strip():
        raise HTTPException(
            status_code=422,
            detail="Prompt is empty. Enable at least one category and add content.",
        )

    duration = extract_duration(categories_raw, fallback=5)

    if len(images) > 9:
        raise HTTPException(status_code=422, detail="Maximum 9 images per scene")

    saved_paths: list[Path] = []
    session_id = uuid.uuid4().hex
    for upload in images:
        if upload.content_type not in ALLOWED_MIME:
            raise HTTPException(
                status_code=415,
                detail=f"Unsupported image type: {upload.content_type}. Use JPEG or PNG.",
            )
        data = await upload.read()
        if len(data) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=413, detail=f"{upload.filename} exceeds 10 MB limit")
        ext = ".jpg" if upload.content_type == "image/jpeg" else ".png"
        dest = UPLOAD_DIR / f"{session_id}_{len(saved_paths)}{ext}"
        async with aiofiles.open(dest, "wb") as fh:
            await fh.write(data)
        saved_paths.append(dest)

    try:
        video_url = run_seedance(
            prompt=prompt,
            image_paths=saved_paths,
            duration=duration,
            resolution=settings.resolution,
            aspect_ratio=settings.aspect_ratio,
            generate_audio=settings.generate_audio,
            seed=settings.seed,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    except Exception as exc:
        msg = str(exc)
        if "401" in msg or "Invalid token" in msg or "Unauthorized" in msg:
            raise HTTPException(
                status_code=401,
                detail=(
                    "Replicate rejected your API token. Open .env and set a valid "
                    "REPLICATE_API_TOKEN from https://replicate.com/account/api-tokens "
                    "(no quotes, no extra words on the line). Restart the server after saving."
                ),
            )
        raise HTTPException(status_code=502, detail=f"Replicate error: {exc}")
    finally:
        for p in saved_paths:
            try:
                p.unlink()
            except OSError:
                pass

    anim_slug = slugify(animation_name) or "animation"
    scene_slug = slugify(scene_name) or f"scene-{scene_index}"
    filename = f"{scene_index:02d}_{scene_slug}.mp4"
    dest_path = OUTPUT_DIR / anim_slug / filename

    try:
        await download_video(video_url, dest_path)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Download error: {exc}")

    local_url = f"/created/{anim_slug}/{filename}"

    return GenerateSceneResponse(
        scene_index=scene_index,
        scene_name=scene_name,
        video_url=video_url,
        video_path=str(dest_path),
        local_url=local_url,
        prompt=prompt,
    )
