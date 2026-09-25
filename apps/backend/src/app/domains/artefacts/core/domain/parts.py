"""F as data: what one part of engine-built content holds, and which lesson unit it covers.

A spec's part schema is the contract every part is checked against before it is stored.
The JSON Schema a writer is shown is built from the same fields the check reads, so what a
writer is told and what the app accepts cannot drift apart.
"""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from enum import Enum

from app.shared.json_types import JsonObject, JsonValue

_FIELD_NAME = re.compile(r"^[a-z][a-z0-9_]{0,39}$")


class Unit(str, Enum):
    """What one part covers: the whole lesson, one of its objectives, or one plan step."""

    LESSON = "lesson"
    LESSON_OBJECTIVE = "lesson_objective"
    PLAN_STEP = "plan_step"


class FieldType(str, Enum):
    TEXT = "text"
    MARKDOWN = "markdown"
    LIST = "list"
    ITEMS = "items"


class PartSchemaError(ValueError):
    """A part schema that cannot be used."""


class PartInvalidError(ValueError):
    """A part that does not match its schema; ``problems`` says where and why."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


@dataclass(frozen=True)
class PartField:
    """One named field of a part. An ``items`` field lists objects with its own fields."""

    name: str
    description: str
    type: FieldType
    required: bool = True
    fields: tuple[PartField, ...] = ()

    def __post_init__(self) -> None:
        """Refuse a field a writer could not be told how to fill."""
        if not _FIELD_NAME.match(self.name):
            raise PartSchemaError(f"field name must be snake_case: {self.name!r}")
        if not self.description.strip():
            raise PartSchemaError(f"field {self.name!r} needs a description")
        if self.type is FieldType.ITEMS:
            if not self.fields:
                raise PartSchemaError(f"items field {self.name!r} needs fields of its own")
            if any(field.type is FieldType.ITEMS for field in self.fields):
                raise PartSchemaError(f"items field {self.name!r} cannot hold items")
            _unique([field.name for field in self.fields], where=self.name)
        elif self.fields:
            raise PartSchemaError(f"only an items field has fields: {self.name!r}")

    @classmethod
    def from_record(cls, record: Mapping[str, object]) -> PartField:
        try:
            return cls(
                name=str(record["name"]),
                description=str(record["description"]),
                type=FieldType(record["type"]),
                required=bool(record.get("required", True)),
                fields=_subfields(record.get("fields")),
            )
        except (KeyError, TypeError) as error:
            raise PartSchemaError(f"field is missing {error}") from error
        except ValueError as error:
            if isinstance(error, PartSchemaError):
                raise
            raise PartSchemaError(str(error)) from error

    def to_record(self) -> JsonObject:
        record: JsonObject = {
            "name": self.name,
            "description": self.description,
            "type": self.type.value,
            "required": self.required,
        }
        if self.fields:
            record["fields"] = [field.to_record() for field in self.fields]
        return record


def _subfields(raw: object) -> tuple[PartField, ...]:
    if raw is None:
        return ()
    if not isinstance(raw, list):
        raise PartSchemaError("an items field's fields are a list of fields")
    fields: list[PartField] = []
    for field in raw:
        if not isinstance(field, Mapping):
            raise PartSchemaError("an items field's fields are a list of fields")
        fields.append(PartField.from_record({str(key): value for key, value in field.items()}))
    return tuple(fields)


def _unique(names: Sequence[str], *, where: str) -> None:
    repeated = sorted({name for name in names if names.count(name) > 1})
    if repeated:
        raise PartSchemaError(f"{where} repeats field names: {', '.join(repeated)}")


def _field_schema(field: PartField) -> JsonObject:
    schema: JsonObject = {"description": field.description}
    if field.type in (FieldType.TEXT, FieldType.MARKDOWN):
        return {**schema, "type": "string", "minLength": 1}
    items = _TEXT_SCHEMA if field.type is FieldType.LIST else _object_schema(field.fields)
    return {**schema, "type": "array", "minItems": 1, "items": items}


def _object_schema(fields: Sequence[PartField]) -> JsonObject:
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {field.name: _field_schema(field) for field in fields},
        "required": [field.name for field in fields if field.required],
    }


_TEXT_SCHEMA: JsonObject = {"type": "string", "minLength": 1}


def _at(where: str, name: str | int) -> str:
    return f"{where}.{name}" if where else str(name)


def _text(raw: object, where: str, problems: list[str]) -> str | None:
    if not isinstance(raw, str) or not raw.strip():
        problems.append(f"{where}: must be text that is not empty")
        return None
    return raw.strip()


def _items(raw: object, where: str, problems: list[str]) -> list[object] | None:
    if not isinstance(raw, list) or not raw:
        problems.append(f"{where}: must be a list with at least one item")
        return None
    return list(raw)


def _checked_field(raw: object, field: PartField, where: str, problems: list[str]) -> JsonValue:
    if field.type in (FieldType.TEXT, FieldType.MARKDOWN):
        return _text(raw, where, problems)
    entries = _items(raw, where, problems) or []
    if field.type is FieldType.LIST:
        return [_text(entry, _at(where, index), problems) for index, entry in enumerate(entries)]
    return [
        _checked_object(entry, field.fields, _at(where, index), problems)
        for index, entry in enumerate(entries)
    ]


def _checked_object(
    raw: object, fields: Sequence[PartField], where: str, problems: list[str]
) -> JsonObject:
    """``raw`` as stored, recording in ``problems`` every way it misses ``fields``."""
    if not isinstance(raw, dict):
        problems.append(f"{where or 'the part'}: must be an object")
        return {}
    given = {str(key): value for key, value in raw.items()}
    stored: JsonObject = {}
    for field in fields:
        value = given.get(field.name)
        if value is None:
            if field.required:
                problems.append(f"{_at(where, field.name)}: is required")
            continue
        stored[field.name] = _checked_field(value, field, _at(where, field.name), problems)
    known = {field.name for field in fields}
    problems.extend(
        f"{_at(where, name)}: is not a field of this part" for name in given if name not in known
    )
    return stored


@dataclass(frozen=True)
class PartSchema:
    """The fields of one part, in the order a reader meets them."""

    fields: tuple[PartField, ...]

    def __post_init__(self) -> None:
        """Refuse a part with nothing a writer must fill."""
        if not self.fields:
            raise PartSchemaError("a part has at least one field")
        _unique([field.name for field in self.fields], where="the part")
        if not any(field.required for field in self.fields):
            raise PartSchemaError("a part has at least one required field")

    @classmethod
    def from_record(cls, record: Sequence[Mapping[str, object]]) -> PartSchema:
        if not isinstance(record, Sequence) or isinstance(record, (str, bytes)):
            raise PartSchemaError("parts is a list of fields")
        return cls(tuple(PartField.from_record(field) for field in record))

    def to_record(self) -> list[JsonObject]:
        return [field.to_record() for field in self.fields]

    def json_schema(self) -> JsonObject:
        """What a writer is shown, from the same fields ``validate`` checks."""
        return _object_schema(self.fields)

    def validate(self, part: object) -> JsonObject:
        """The part as stored, with text stripped and unset optional fields dropped."""
        problems: list[str] = []
        stored = _checked_object(part, self.fields, "", problems)
        if problems:
            raise PartInvalidError(problems)
        return stored

    def summary(self) -> tuple[str, ...]:
        """F in words, one line per field, for the places that list a spec's structure."""
        return tuple(_line(field) for field in self.fields)


def _line(field: PartField) -> str:
    line = f"{field.name}: {field.description}"
    if field.fields:
        line += " (each with " + ", ".join(sub.name for sub in field.fields) + ")"
    return line if field.required else f"{line} (optional)"
