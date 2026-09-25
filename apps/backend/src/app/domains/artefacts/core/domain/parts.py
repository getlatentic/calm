"""F as data: what one part of engine-built content holds, and which lesson unit it covers.

A spec's part schema is the contract every part is checked against before it is stored.
The same schema gives the JSON Schema a writer is shown, so what a writer is told and what
the app accepts cannot drift apart.
"""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from enum import Enum
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, create_model

from app.shared.json_types import JsonObject

_FIELD_NAME = re.compile(r"^[a-z][a-z0-9_]{0,39}$")
_NonEmpty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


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
    def from_record(cls, record: Mapping[str, Any]) -> PartField:
        try:
            return cls(
                name=str(record["name"]),
                description=str(record["description"]),
                type=FieldType(record["type"]),
                required=bool(record.get("required", True)),
                fields=tuple(cls.from_record(field) for field in record.get("fields") or ()),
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


def _unique(names: Sequence[str], *, where: str) -> None:
    repeated = sorted({name for name in names if names.count(name) > 1})
    if repeated:
        raise PartSchemaError(f"{where} repeats field names: {', '.join(repeated)}")


def _annotation(field: PartField) -> Any:
    if field.type in (FieldType.TEXT, FieldType.MARKDOWN):
        return _NonEmpty
    if field.type is FieldType.LIST:
        return Annotated[list[_NonEmpty], Field(min_length=1)]
    item = _model(field.name, field.fields)
    # The item model is built from the spec at run time, so no static type can name it.
    return Annotated[list[item], Field(min_length=1)]  # ty: ignore[invalid-type-form]


def _model(name: str, fields: Sequence[PartField]) -> type[BaseModel]:
    definitions: dict[str, Any] = {}
    for field in fields:
        annotation = _annotation(field)
        if field.required:
            definitions[field.name] = (annotation, Field(description=field.description))
        else:
            definitions[field.name] = (
                annotation | None,
                Field(default=None, description=field.description),
            )
    return create_model(  # type: ignore[call-overload]
        _title(name), __config__=ConfigDict(extra="forbid"), **definitions
    )


def _title(name: str) -> str:
    return "".join(word.capitalize() for word in name.split("_")) or "Part"


def _where(location: Sequence[int | str]) -> str:
    return ".".join(str(step) for step in location) or "part"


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
    def from_record(cls, record: Sequence[Mapping[str, Any]]) -> PartSchema:
        if not isinstance(record, Sequence) or isinstance(record, (str, bytes)):
            raise PartSchemaError("parts is a list of fields")
        return cls(tuple(PartField.from_record(field) for field in record))

    def to_record(self) -> list[JsonObject]:
        return [field.to_record() for field in self.fields]

    def json_schema(self) -> JsonObject:
        """What a writer is shown: the same model that checks the part."""
        return _model("part", self.fields).model_json_schema()

    def validate(self, part: object) -> JsonObject:
        """The part as stored, stripped and with unset optional fields dropped."""
        try:
            parsed = _model("part", self.fields).model_validate(part)
        except ValidationError as error:
            raise PartInvalidError(
                [f"{_where(problem['loc'])}: {problem['msg']}" for problem in error.errors()]
            ) from error
        return parsed.model_dump(mode="json", exclude_none=True)

    def summary(self) -> tuple[str, ...]:
        """F in words, one line per field, for the places that list a spec's structure."""
        return tuple(_line(field) for field in self.fields)


def _line(field: PartField) -> str:
    line = f"{field.name}: {field.description}"
    if field.fields:
        line += " (each with " + ", ".join(sub.name for sub in field.fields) + ")"
    return line if field.required else f"{line} (optional)"
