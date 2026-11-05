"""Check the sections of a revision note against what a learner revising alone needs.

Reads one JSON object on standard input:

    {"draft": {"sections": [{"unit_id": "...", "part": {...}}]}}

Writes a JSON list of faults, each naming its section; an empty list means the note passes.
Limits are in config.json. Uses the Python standard library only.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from revision_note_rules.review import review  # noqa: E402


def main() -> None:
    json.dump(review(json.load(sys.stdin)), sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
