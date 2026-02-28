from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from jsonschema import Draft7Validator


def _load_pack_schema() -> dict[str, Any]:
    schema_path = Path(__file__).resolve().parent / "schemas" / "pack_manifest.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))


def validate_pack_manifest(pack_manifest: dict[str, Any]) -> list[dict[str, Any]]:
    schema = _load_pack_schema()
    validator = Draft7Validator(schema)
    errors = []
    for error in validator.iter_errors(pack_manifest):
        errors.append({"path": list(error.path), "message": error.message})
    return errors
