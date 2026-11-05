"""Check the slides of a draft against what the plan and the approved note hold.

Reads one JSON object on standard input:

    {"draft": {"sections": [{"unit_id": "...", "part": {"slides": [...]}}]},
     "source": {"note": {"<step>": "<the step's note>"}, "objectives": ["..."]}}

``source`` is null for a draft that is not made from a lesson. Writes a JSON list of faults,
each naming its step and slide; an empty list means the slides pass. Limits are in config.json.
Uses the Python standard library only.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from slide_rules.review import review  # noqa: E402


def main() -> None:
    json.dump(review(json.load(sys.stdin)), sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
