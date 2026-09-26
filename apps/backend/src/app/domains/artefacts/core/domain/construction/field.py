"""A construction as a part field holds it: steps and claimed results in, procedure and drawing out.

The writer gives the steps, each with the sentence the class reads, and the results the
construction claims. What is stored adds the numbered procedure and the drawing, made here from
where the steps put everything, so the drawing always shows the construction the steps describe.
"""

from __future__ import annotations

from app.domains.artefacts.core.domain.construction.claims import check
from app.domains.artefacts.core.domain.construction.drawing import tikz
from app.domains.artefacts.core.domain.construction.figure import ConstructionError
from app.domains.artefacts.core.domain.construction.robust import rests_on_placing
from app.domains.artefacts.core.domain.construction.steps import run
from app.domains.artefacts.core.domain.construction.wording import misread, procedure
from app.shared.json_types import JsonObject, JsonValue

#: What the app adds to a stored construction; a writer's own copy of them is replaced.
DERIVED = ("procedure", "drawing")


def _json(value: object) -> JsonValue:
    """``value`` as JSON: its scalars kept, its lists and objects narrowed all the way down."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, list):
        return [_json(item) for item in value]
    if isinstance(value, dict):
        return {str(key): _json(item) for key, item in value.items()}
    raise ConstructionError(f"{value!r} is not a value a construction holds")


def _objects(raw: object, what: str) -> list[JsonObject]:
    found = _json(raw)
    if not isinstance(found, list):
        raise ConstructionError(f"{what} is a list of objects")
    objects = [item for item in found if isinstance(item, dict)]
    if len(objects) != len(found):
        raise ConstructionError(f"{what} is a list of objects")
    return objects


def _read(raw: object) -> tuple[list[JsonObject], list[JsonObject]]:
    """The steps and the claimed results, refused when they are not lists of objects."""
    given = _json(raw) if isinstance(raw, dict) else None
    if not isinstance(given, dict):
        raise ConstructionError("a construction is an object with steps and a result")
    steps = _objects(given.get("steps"), "steps")
    if not steps:
        raise ConstructionError("a construction has at least one step")
    return steps, _objects(given.get("result", []), "result")


def construct(raw: object) -> tuple[JsonObject, list[str]]:
    """The construction as stored, and every reason it cannot be stored."""
    try:
        stored_steps, stored_claims = _read(raw)
        steps: list[dict[str, object]] = [{**step} for step in stored_steps]
        claims: list[dict[str, object]] = [{**claim} for claim in stored_claims]
        figure = run(steps)
    except ConstructionError as error:
        return {}, [str(error)]
    wrong = [*check(figure, claims), *misread(steps, claims)]
    if not claims:
        wrong.append("state the result the construction makes, so it can be checked")
    elif not wrong:
        wrong = rests_on_placing(steps, claims)
    stored: JsonObject = {
        "steps": [*stored_steps],
        "result": [*stored_claims],
        "procedure": procedure(steps),
        "drawing": tikz(figure),
    }
    return stored, wrong
