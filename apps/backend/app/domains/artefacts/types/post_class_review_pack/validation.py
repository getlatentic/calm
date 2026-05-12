from __future__ import annotations

import json
from pathlib import Path

from jsonschema import Draft7Validator

from app.shared.json_types import JsonObject


def _load_review_pack_schema() -> JsonObject:
    schema_path = Path(__file__).resolve().parent / "contracts" / "pack_manifest.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))


def validate_review_pack_manifest(pack_manifest: JsonObject) -> list[JsonObject]:
    validator = Draft7Validator(_load_review_pack_schema())
    errors: list[JsonObject] = []
    for error in validator.iter_errors(pack_manifest):
        errors.append({"path": list(error.path), "message": error.message})
    return errors
