from __future__ import annotations

import re

from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import BloomLevel

BLOOM_VERB_MAP: dict[str, BloomLevel] = {
    "list": "remember",
    "name": "remember",
    "state": "remember",
    "define": "remember",
    "identify": "remember",
    "recall": "remember",
    "recognise": "remember",
    "recognize": "remember",
    "count": "remember",
    "write": "remember",
    "read": "remember",
    "explain": "understand",
    "describe": "understand",
    "discuss": "understand",
    "distinguish": "understand",
    "classify": "understand",
    "compare": "understand",
    "convert": "apply",
    "solve": "apply",
    "calculate": "apply",
    "apply": "apply",
    "use": "apply",
    "draw": "apply",
    "construct": "apply",
    "find": "apply",
    "determine": "apply",
    "analyze": "analyze",
    "analyse": "analyze",
    "differentiate": "analyze",
    "examine": "analyze",
    "verify": "analyze",
}

_WORD_RE = re.compile(r"[A-Za-z]+")
_BLOOM_ORDER: dict[BloomLevel, int] = {
    "remember": 0,
    "understand": 1,
    "apply": 2,
    "analyze": 3,
}


def infer_bloom_level(verb: str) -> BloomLevel:
    return BLOOM_VERB_MAP.get(verb.lower().strip(), "apply")


def extract_primary_verb(objective_text: str) -> str:
    for token in _WORD_RE.findall(objective_text):
        normalized = token.lower().strip()
        if normalized in BLOOM_VERB_MAP:
            return normalized
    return (
        _WORD_RE.findall(objective_text)[0].lower() if _WORD_RE.findall(objective_text) else "apply"
    )


def bloom_level_rank(level: BloomLevel) -> int:
    return _BLOOM_ORDER[level]
