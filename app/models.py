from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field, field_validator


class CategoryEntry(BaseModel):
    enabled: bool = False
    content: str = ""


class GlobalSettings(BaseModel):
    resolution: str = Field(default="720p")
    aspect_ratio: str = Field(default="16:9")
    generate_audio: bool = Field(default=True)
    seed: Optional[int] = Field(default=None)
    base_prompt: str = Field(default="")

    @field_validator("resolution")
    @classmethod
    def _valid_resolution(cls, v: str) -> str:
        allowed = {"480p", "720p"}
        if v not in allowed:
            raise ValueError(f"resolution must be one of {allowed}")
        return v

    @field_validator("aspect_ratio")
    @classmethod
    def _valid_aspect(cls, v: str) -> str:
        allowed = {"16:9", "4:3", "1:1", "3:4", "9:16", "21:9", "9:21", "adaptive"}
        if v not in allowed:
            raise ValueError(f"aspect_ratio must be one of {allowed}")
        return v


class Scene(BaseModel):
    name: str = Field(..., min_length=1)
    categories: dict[str, CategoryEntry] = Field(default_factory=dict)


class Animation(BaseModel):
    name: str = Field(..., min_length=1)
    settings: GlobalSettings = Field(default_factory=GlobalSettings)
    scenes: list[Scene] = Field(..., min_length=1)


class ScenePayloadPreview(BaseModel):
    scene_index: int
    scene_name: str
    prompt: str
    duration: int
    resolution: str
    aspect_ratio: str
    generate_audio: bool
    seed: Optional[int]
    image_count: int
    categories_included: list[str]


class GenerateSceneResponse(BaseModel):
    scene_index: int
    scene_name: str
    video_url: str
    video_path: str
    local_url: str
    prompt: str
