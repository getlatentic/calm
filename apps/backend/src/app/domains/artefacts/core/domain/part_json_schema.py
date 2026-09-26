"""The JSON Schema a writer is shown for a part, built from the fields the check reads."""

from __future__ import annotations

from collections.abc import Sequence

from app.domains.artefacts.core.domain.part_fields import (
    KIND_KEY,
    FieldType,
    PartField,
    PartKind,
)
from app.shared.json_types import JsonObject

_TEXT: JsonObject = {"type": "string", "minLength": 1}
_SCALARS: dict[FieldType, JsonObject] = {
    FieldType.TEXT: _TEXT,
    FieldType.MARKDOWN: _TEXT,
    FieldType.TIKZ: {**_TEXT, "pattern": r"\\begin\{tikzpicture\}"},
    FieldType.WHOLE_NUMBER: {"type": "integer", "minimum": 0},
    FieldType.YES_NO: {"type": "boolean"},
}


def _kind_schema(kind: PartKind) -> JsonObject:
    return {
        "description": kind.description,
        **object_schema(kind.fields, first={KIND_KEY: {"const": kind.name}}),
    }


def _item_schema(field: PartField) -> JsonObject:
    if field.kinds:
        return {"oneOf": [_kind_schema(kind) for kind in field.kinds]}
    return object_schema(field.fields)


_STEP_DESCRIPTION = (
    "One step, with say: the sentence the class reads, and one action. "
    'Place a point: {"point": "A", "at": [x, y]}, or on a line {"point": "C", "on": ["A", "B"], '
    '"at": 0.5}, or where two arcs or lines meet {"point": "F", "meet": ["a1", ["A", "B"]], '
    '"side": "above"}; side (above, below, left or right) picks one when there are two. '
    "An arc meets a line named by two points where it cuts the part drawn between them. "
    'Draw an arc: {"arc": "a1", "centre": "C", "radius": 2} or with the '
    'compasses set to a length {"radius": ["C", "D"]}. Rule a line: {"line": ["A", "B"]}. '
    'With a set square: {"parallel": "l", "to": ["A", "B"], "through": "P"} or '
    '{"perpendicular": "m", "to": ["A", "B"], "through": "P", "foot": "Q"}. '
    "A construction the class already knows, as one step: an angle of 60, 90 or 120 at B on "
    'BA {"angle": 60, "arm": ["B", "A"], "point": "C", "side": "above"}, or a bisection '
    '{"bisect": ["A", "B", "C"], "point": "F"} for angle ABC, {"bisect": ["A", "B"], '
    '"point": "M"} for line AB.'
)
_CONSTRUCTION: JsonObject = {
    "type": "object",
    "properties": {
        "steps": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "description": _STEP_DESCRIPTION,
                "properties": {"say": {"type": "string"}},
                "required": ["say"],
            },
        },
        "result": {
            "type": "array",
            "description": (
                'What the construction makes, checked: {"angle": ["F", "C", "B"], "is": 90}, '
                '{"equal": [["A", "M"], ["M", "B"]]} for lengths, '
                '{"equal": [["A", "B", "F"], ["F", "B", "C"]]} for angles, '
                'or {"parallel": [["A", "B"], "l"]}.'
            ),
            "items": {"type": "object"},
        },
    },
    "required": ["steps", "result"],
}


def _field_schema(field: PartField) -> JsonObject:
    described: JsonObject = {"description": field.description}
    if field.type is FieldType.TEXT and field.options:
        return {**described, "type": "string", "enum": list(field.options)}
    if field.type in _SCALARS:
        return {**described, **_SCALARS[field.type]}
    if field.type is FieldType.GROUP:
        return {**described, **object_schema(field.fields)}
    if field.type is FieldType.CONSTRUCTION:
        return {**described, **_CONSTRUCTION}
    items = _TEXT if field.type is FieldType.LIST else _item_schema(field)
    return {**described, "type": "array", "minItems": field.min_items, "items": items}


def object_schema(fields: Sequence[PartField], *, first: JsonObject | None = None) -> JsonObject:
    """An object with ``fields``, after any ``first`` properties, each of which is required."""
    leading = first or {}
    properties: JsonObject = {**leading, **{field.name: _field_schema(field) for field in fields}}
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": properties,
        "required": [*leading, *(field.name for field in fields if field.required)],
    }
