from __future__ import annotations

import os
from pathlib import Path
from typing import Optional

import replicate


def run_seedance(
    prompt: str,
    image_paths: list[Path],
    duration: int,
    resolution: str,
    aspect_ratio: str,
    generate_audio: bool,
    seed: Optional[int],
) -> str:
    """Call the Seedance 2.0 Fast model and return the output video URL."""
    token = (os.environ.get("REPLICATE_API_TOKEN") or "").strip()
    if not token:
        raise RuntimeError(
            "REPLICATE_API_TOKEN is not set. "
            "Copy .env.example to .env and add your token from https://replicate.com/account/api-tokens"
        )
    if not token.startswith("r8_"):
        raise RuntimeError(
            "REPLICATE_API_TOKEN looks invalid (should start with r8_). "
            "Check .env for typos or extra text after the token."
        )

    handles = []
    try:
        handles = [open(p, "rb") for p in image_paths]

        payload: dict = {
            "prompt": prompt,
            "duration": duration,
            "resolution": resolution,
            "aspect_ratio": aspect_ratio,
            "generate_audio": generate_audio,
            "reference_images": handles,
            "reference_audios": [],
            "reference_videos": [],
        }
        if seed is not None:
            payload["seed"] = seed

        output = replicate.run("bytedance/seedance-2.0-fast", input=payload)

        # Output schema: { "type": "string", "format": "uri" }
        if hasattr(output, "url"):
            return output.url
        return str(output)
    finally:
        for fh in handles:
            fh.close()
