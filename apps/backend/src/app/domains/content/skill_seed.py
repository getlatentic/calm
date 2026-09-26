"""Read the skills shipped beside this module, one ``SKILL.md`` per folder."""

from __future__ import annotations

from functools import cache
from pathlib import Path

from app.domains.content.domain.skills import Skill

SKILLS_PATH = Path(__file__).with_name("skills")


@cache
def seed_skills() -> tuple[Skill, ...]:
    """Each shipped skill at the revision its file declares, by slug."""
    return tuple(
        Skill.from_markdown(folder.name, (folder / "SKILL.md").read_text(encoding="utf-8"))
        for folder in sorted(SKILLS_PATH.iterdir())
        if (folder / "SKILL.md").is_file()
    )
