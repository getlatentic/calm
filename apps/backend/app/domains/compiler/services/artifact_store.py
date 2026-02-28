from __future__ import annotations

import json
from pathlib import Path
from typing import Any


class ArtifactStore:
    """Filesystem-backed artifact storage for exported compiler outputs."""

    def __init__(self, root: Path | None = None) -> None:
        if root is None:
            root = Path(__file__).resolve().parents[4] / ".artifacts"
        self.root = root

    def export_pack(self, pack_id: str, manifest: dict[str, Any]) -> dict[str, Any]:
        export_dir = self.root / "exports" / "packs" / pack_id
        export_dir.mkdir(parents=True, exist_ok=True)
        manifest_path = export_dir / "manifest.json"
        manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return {
            "manifest_path": str(manifest_path),
            "export_dir": str(export_dir),
        }
