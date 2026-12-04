"""The eight stages, read from shared/stages.json, the one place both halves of the app read them."""

import json

from accountable.config import REPO_DIR

STAGES: list[dict] = json.loads((REPO_DIR / "shared" / "stages.json").read_text(encoding="utf-8"))
STAGE_KEYS: list[str] = [stage["key"] for stage in STAGES]
OPEN_STAGES: list[str] = [stage["key"] for stage in STAGES if stage["open"]]
_BY_KEY = {stage["key"]: stage for stage in STAGES}

WON = "won"
LOST = "lost"


def is_stage(key: object) -> bool:
    return isinstance(key, str) and key in _BY_KEY


def usual_probability(key: str) -> int:
    return _BY_KEY[key]["probability"]


def is_open(key: str) -> bool:
    return _BY_KEY[key]["open"]


def stage_index(key: str) -> int:
    return STAGE_KEYS.index(key)


def stage_name(key: str) -> str:
    return _BY_KEY[key]["name"]
