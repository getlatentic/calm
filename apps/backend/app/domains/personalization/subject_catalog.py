from __future__ import annotations

import json
from pathlib import Path
from typing import Any

_FALLBACK_CATALOG: dict[str, Any] = {
    "curriculum": "Senior Secondary Curriculum Offering",
    "subject_slots": {
        "total_subjects": 9,
        "compulsory_subjects": 5,
        "field_core_subjects": 3,
        "trade_subjects": 1,
        "notes": [
            "Compulsory list includes the 'One Trade Subject' slot.",
            "Trade subject is selected from trade_subjects and fills that slot.",
        ],
    },
    "core_compulsory_subjects": [
        "English Language",
        "General Mathematics",
        "Citizenship and Heritage Studies",
        "Digital Technologies",
        "One Trade Subject",
    ],
    "fields_of_study": {
        "Science": [
            "Biology",
            "Chemistry",
            "Physics",
            "Agriculture",
            "Further Mathematics",
            "Physical Education",
            "Health Education",
            "Foods & Nutrition",
            "Geography",
            "Technical Drawing",
        ],
        "Humanities": [
            "Nigerian History",
            "Government",
            "Christian Religious Studies",
            "Islamic Studies",
            "One Nigerian language",
            "French",
            "Arabic",
            "Visual Arts",
            "Music",
            "Literature in English",
            "Home Management",
            "Catering craft",
        ],
        "Business": [
            "Accounting",
            "Commerce",
            "Marketing",
            "Economics",
        ],
    },
    "trade_subjects": [
        "Solar Photovoltaic installation and maintenance",
        "Fashion design and garment making",
        "Livestock farming",
        "Beauty and cosmetology",
        "Computer hardware and GSM repairs",
        "Horticulture and crop production",
    ],
}


def _find_catalog_path() -> Path | None:
    for parent in Path(__file__).resolve().parents:
        candidate = parent / "docs" / "data" / "ss-subjects.json"
        if candidate.exists():
            return candidate
    return None


def load_subject_catalog() -> dict[str, Any]:
    path = _find_catalog_path()
    if path is None:
        return _FALLBACK_CATALOG
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return _FALLBACK_CATALOG
