"""Check the questions of a class test: their shape, their stems, and the size they test.

Reads one JSON object on standard input:

    {"draft": {"sections": [{"unit_id": "...", "part": {"questions": [...]}}]},
     "source": {"objectives_by_step": {"<step>": "<its objective>"}} | null}

Writes a JSON list of faults, each naming its step and question; an empty list means the test
passes. The letters of the options are in config.json. Uses the Python standard library only.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from class_test_rules.review import review  # noqa: E402


def main() -> None:
    json.dump(review(json.load(sys.stdin)), sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
