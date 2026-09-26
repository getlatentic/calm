"""Check a part against its fields: the part as stored, or every place it misses them."""

from __future__ import annotations

from collections.abc import Sequence

from app.domains.artefacts.core.domain.construction.field import construct
from app.domains.artefacts.core.domain.part_fields import (
    KIND_KEY,
    FieldType,
    PartField,
    PartInvalidError,
)
from app.shared.json_types import JsonObject, JsonValue

TIKZ_BEGIN = "\\begin{tikzpicture}"


def _at(where: str, name: str | int) -> str:
    return f"{where}.{name}" if where else str(name)


class _Check:
    """One pass over a part, recording every problem instead of stopping at the first."""

    def __init__(self) -> None:
        self.problems: list[str] = []

    def text(self, raw: object, field: PartField, where: str) -> str | None:
        if not isinstance(raw, str) or not raw.strip():
            self.problems.append(f"{where}: must be text that is not empty")
            return None
        if field.options and raw.strip() not in field.options:
            self.problems.append(f"{where}: must be one of: {', '.join(field.options)}")
        return raw.strip()

    def drawing(self, raw: object, field: PartField, where: str) -> str | None:
        source = self.text(raw, field, where)
        if source is not None and TIKZ_BEGIN not in source:
            self.problems.append(f"{where}: must be a tikzpicture environment")
        return source

    def construction(self, raw: object, where: str) -> JsonObject:
        stored, wrong = construct(raw)
        self.problems.extend(f"{where}: {problem}" for problem in wrong)
        return stored

    def whole_number(self, raw: object, where: str) -> int | None:
        if isinstance(raw, bool) or not isinstance(raw, int) or raw < 0:
            self.problems.append(f"{where}: must be a whole number")
            return None
        return raw

    def yes_no(self, raw: object, where: str) -> bool | None:
        if not isinstance(raw, bool):
            self.problems.append(f"{where}: must be true or false")
            return None
        return raw

    def entries(self, raw: object, field: PartField, where: str) -> list[object]:
        if not isinstance(raw, list) or len(raw) < field.min_items:
            self.problems.append(f"{where}: must be a list{_at_least(field.min_items)}")
            return []
        return list(raw)

    def field(self, raw: object, field: PartField, where: str) -> JsonValue:
        if field.type in (FieldType.TEXT, FieldType.MARKDOWN):
            return self.text(raw, field, where)
        if field.type is FieldType.TIKZ:
            return self.drawing(raw, field, where)
        if field.type is FieldType.CONSTRUCTION:
            return self.construction(raw, where)
        if field.type is FieldType.WHOLE_NUMBER:
            return self.whole_number(raw, where)
        if field.type is FieldType.YES_NO:
            return self.yes_no(raw, where)
        if field.type is FieldType.GROUP:
            return self.record(raw, field.fields, where)
        entries = self.entries(raw, field, where)
        if field.type is FieldType.LIST:
            return [
                self.text(entry, field, _at(where, index)) for index, entry in enumerate(entries)
            ]
        return [self.item(entry, field, _at(where, index)) for index, entry in enumerate(entries)]

    def item(self, raw: object, field: PartField, where: str) -> JsonObject:
        if not field.kinds:
            return self.record(raw, field.fields, where)
        if not isinstance(raw, dict):
            self.problems.append(f"{where}: must be an object")
            return {}
        given = {str(key): value for key, value in raw.items()}
        kind = next((kind for kind in field.kinds if kind.name == given.get(KIND_KEY)), None)
        if kind is None:
            names = ", ".join(kind.name for kind in field.kinds)
            self.problems.append(f"{_at(where, KIND_KEY)}: must be one of: {names}")
            return {}
        rest = {key: value for key, value in given.items() if key != KIND_KEY}
        return {KIND_KEY: kind.name, **self.record(rest, kind.fields, where)}

    def record(self, raw: object, fields: Sequence[PartField], where: str) -> JsonObject:
        """``raw`` as stored, recording every way it misses ``fields``."""
        if not isinstance(raw, dict):
            self.problems.append(f"{where or 'the part'}: must be an object")
            return {}
        given = {str(key): value for key, value in raw.items()}
        stored: JsonObject = {}
        for field in fields:
            value = given.get(field.name)
            if value is None:
                if field.required:
                    self.problems.append(f"{_at(where, field.name)}: is required")
                continue
            stored[field.name] = self.field(value, field, _at(where, field.name))
        known = {field.name for field in fields}
        self.problems.extend(
            f"{_at(where, name)}: is not a field of this part"
            for name in given
            if name not in known
        )
        return stored


def _at_least(count: int) -> str:
    if count == 0:
        return ""
    return " with at least one item" if count == 1 else f" with at least {count} items"


def checked_part(part: object, fields: Sequence[PartField]) -> JsonObject:
    """``part`` as stored, with text stripped and unset optional fields dropped."""
    check = _Check()
    stored = check.record(part, fields, "")
    if check.problems:
        raise PartInvalidError(check.problems)
    return stored
