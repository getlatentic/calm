from __future__ import annotations

from typing import TYPE_CHECKING, TypeAlias

JsonPrimitive: TypeAlias = str | int | float | bool | None

# Recursive JSON value. Two spellings of the same type, because mypy and Pydantic
# disagree about recursive aliases:
#   - mypy rejects the typing_extensions.TypeAliasType spelling as "cyclic" and
#     then silently treats JsonValue as Any (masking real errors), so for the
#     type checkers we use the string-forward-reference alias they both resolve.
#   - Pydantic needs a *runtime* type to build schemas for models with JsonObject
#     fields; the string alias is not one, so at runtime we keep TypeAliasType.
if TYPE_CHECKING:
    JsonValue: TypeAlias = (
        "str | int | float | bool | None | list[JsonValue] | dict[str, JsonValue]"
    )
else:
    from typing_extensions import TypeAliasType

    JsonValue = TypeAliasType(
        "JsonValue",
        JsonPrimitive | list["JsonValue"] | dict[str, "JsonValue"],
    )

JsonObject: TypeAlias = dict[str, JsonValue]
