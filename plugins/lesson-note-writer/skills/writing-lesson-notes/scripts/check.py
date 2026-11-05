"""Check a lesson note's steps against each other and against what a note must hold.

Reads one JSON object on standard input:

    {"draft": {"sections": [{"unit_id": "...", "part": {...}}]}, "source": {...} | null}

Writes a JSON list of faults, each naming its step; an empty list means the note passes.
Limits and field names are in config.json. Uses the Python standard library only.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lesson_note_rules.review import review  # noqa: E402


def main() -> None:
    json.dump(review(json.load(sys.stdin)), sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
