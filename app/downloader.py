from __future__ import annotations

from pathlib import Path

import httpx


async def download_video(url: str, dest: Path) -> None:
    """Stream-download a video URL to disk. Skip if the file already exists."""
    if dest.exists():
        return

    dest.parent.mkdir(parents=True, exist_ok=True)

    async with httpx.AsyncClient(follow_redirects=True, timeout=300) as client:
        async with client.stream("GET", url) as response:
            response.raise_for_status()
            with open(dest, "wb") as fh:
                async for chunk in response.aiter_bytes(chunk_size=65536):
                    fh.write(chunk)
