from __future__ import annotations

from typing import TYPE_CHECKING, TypeAlias

JsonPrimitive: TypeAlias = str | int | float | bool | None

# Recursive JSON value. Two spellings, for two reasons:
#   - mypy/Pydantic disagree on recursive aliases: mypy rejects the
#     typing_extensions.TypeAliasType spelling as "cyclic" (then treats it as Any,
#     masking errors), while Pydantic needs that runtime TypeAliasType to build
#     schemas for models with JsonObject fields. So the checkers get a string
#     forward-reference alias; the runtime keeps TypeAliasType.
#   - The checker spelling uses *covariant* Sequence/Mapping, not list/dict, so a
#     concrete payload (list[str], list[SomeDict], …) satisfies JsonValue — list
#     and dict are invariant and would spuriously reject them. The runtime
#     spelling stays list/dict because Pydantic validates JSON into those.
if TYPE_CHECKING:
    from collections.abc import Mapping, Sequence

    JsonValue: TypeAlias = (
        "str | int | float | bool | None | Sequence[JsonValue] | Mapping[str, JsonValue]"
    )
else:
    from typing_extensions import TypeAliasType

    JsonValue = TypeAliasType(
        "JsonValue",
        JsonPrimitive | list["JsonValue"] | dict[str, "JsonValue"],
    )

JsonObject: TypeAlias = dict[str, JsonValue]
