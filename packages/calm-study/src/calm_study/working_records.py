"""Harness inputs kept in the private working-records dataset on the Hub, not in git.

No fetch places them: the dataset is private, and only the development harnesses read them.
A person with access copies a file or folder back to where its harness reads it.
"""

from __future__ import annotations

from pathlib import Path

WORKING_RECORDS = "tosinamuda/ng-jss1-math-working-records"


def working_input(path: Path, held_at: str) -> Path:
    """The path, if it has been copied back; a refusal naming where it is held otherwise."""
    if not path.exists():
        raise SystemExit(
            f"{path} is not in git: copy {held_at} from the private {WORKING_RECORDS} dataset "
            "on the Hugging Face Hub to that path"
        )
    return path
