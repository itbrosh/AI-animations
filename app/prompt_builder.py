from __future__ import annotations

# (key, display label) — order preserved in composed prompts
PROMPT_CATEGORIES: list[tuple[str, str]] = [
    ("scene_number", "Scene number"),
    ("duration", "Duration"),
    ("scene_goal", "Scene goal"),
    ("comedy_beat", "Comedy beat"),
    ("location", "Location"),
    ("characters_present", "Characters present"),
    ("character_design_notes", "Character design notes"),
    ("character_actions", "Character actions"),
    ("facial_expressions", "Facial expressions"),
    ("camera_framing", "Camera framing"),
    ("camera_movement", "Camera movement"),
    ("visual_style", "Visual style"),
    ("animation_style", "Animation style"),
    ("background_details", "Background details"),
    ("props", "Props"),
    ("on_screen_hebrew_text", "On-screen Hebrew text"),
    ("fake_graphics_ui", "Fake graphics / UI overlays"),
    ("audio_sound_effects", "Audio / sound effects"),
    ("pacing", "Pacing"),
    ("transition", "Transition"),
    ("consistency_anchors", "Consistency anchors"),
]

CATEGORY_KEYS = {k for k, _ in PROMPT_CATEGORIES}


def merge_prompts(base_prompt: str, scene_prompt: str) -> str:
    """Prepend global base prompt to the per-scene composed prompt."""
    base = base_prompt.strip()
    scene = scene_prompt.strip()
    if base and scene:
        return f"{base}\n\n{scene}"
    return base or scene


def compose_prompt(categories: dict[str, dict]) -> str:
    """Build the Replicate prompt: enabled category contents only, in order, comma-separated."""
    parts: list[str] = []
    for key, _label in PROMPT_CATEGORIES:
        entry = categories.get(key) or {}
        if not entry.get("enabled"):
            continue
        content = str(entry.get("content") or "").strip()
        if not content:
            continue
        parts.append(content)
    return ", ".join(parts)


def extract_duration(categories: dict[str, dict], fallback: int = 5) -> int:
    """Read duration seconds from the Duration category, or use fallback."""
    entry = categories.get("duration") or {}
    if not entry.get("enabled"):
        return fallback
    raw = str(entry.get("content") or "").strip()
    if not raw:
        return fallback
    try:
        value = int(raw)
        return max(1, min(15, value))
    except ValueError:
        return fallback
