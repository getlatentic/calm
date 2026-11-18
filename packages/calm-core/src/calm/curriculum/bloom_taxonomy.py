"""Bloom's-taxonomy levels and the verb that names each objective's level.

The lesson plan and the textbook linkage both read objectives through this one map.
"""

from __future__ import annotations

from typing import Literal

BloomLevel = Literal["remember", "understand", "apply", "analyze"]

# Lower-case verb → Bloom level. Narrowing it changes how existing objectives are read.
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
    "interpret": "understand",
    "convert": "apply",
    "solve": "apply",
    "calculate": "apply",
    "apply": "apply",
    "use": "apply",
    "draw": "apply",
    "construct": "apply",
    "find": "apply",
    "determine": "apply",
    "compute": "apply",
    "add": "apply",
    "subtract": "apply",
    "multiply": "apply",
    "divide": "apply",
    "round": "apply",
    "estimate": "apply",
    "approximate": "apply",
    "express": "apply",
    "present": "apply",
    "bisect": "apply",
    "measure": "apply",
    "analyze": "analyze",
    "analyse": "analyze",
    "differentiate": "analyze",
    "examine": "analyze",
    "verify": "analyze",
}
