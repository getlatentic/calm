"""Write every arm's snapshot to disk."""

from __future__ import annotations

from scripts.prompt_snapshots import SNAPSHOT_DIR
from scripts.prompt_snapshots.arms import every_arm
from scripts.prompt_snapshots.render import snapshot_name, snapshot_text


def main() -> int:
    SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
    for arm in every_arm():
        path = SNAPSHOT_DIR / snapshot_name(arm)
        text = snapshot_text(arm)
        changed = not path.exists() or path.read_text(encoding="utf-8") != text
        path.write_text(text, encoding="utf-8")
        print(f"{'wrote' if changed else 'unchanged'} {path.relative_to(SNAPSHOT_DIR.parents[2])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
