"""A construction's result must not rest on exactly where a point was placed by hand.

A point marked on a line can be anywhere on it, and a point placed once the compasses are in
use is not a given of the construction. So each such point is moved a little and the
construction run again: a result that no longer holds was set by the placing, not constructed.
"""

from __future__ import annotations

from app.domains.artefacts.core.domain.construction.claims import untrue
from app.domains.artefacts.core.domain.construction.figure import ConstructionError, number
from app.domains.artefacts.core.domain.construction.steps import actions, run

#: How far a moved point goes: along its line, as a fraction of it, or across the page.
_ALONG = 0.1
_ACROSS = (0.37, 0.23)
_COMPASSES = ("arc", "angle", "bisect")


def _moved(step: dict[str, object], compasses_used: bool) -> dict[str, object] | None:
    """The step with its point moved, when the point is one placed by hand and not a given."""
    if actions(step) != ["point"] or "meet" in step:
        return None
    if "on" in step:
        at = number(step.get("at", 0.5), "at")
        return {**step, "at": at + _ALONG if at <= 0.5 else at - _ALONG}
    place = step.get("at")
    if compasses_used and isinstance(place, list) and len(place) == 2:
        x, y = (number(value, "a coordinate") for value in place)
        return {**step, "at": [x + _ACROSS[0], y + _ACROSS[1]]}
    return None


def rests_on_placing(steps: list[dict[str, object]], claims: list[dict[str, object]]) -> list[str]:
    """Each point placed by hand whose exact place the claimed results depend on."""
    wrong = []
    compasses_used = False
    for index, step in enumerate(steps):
        moved = _moved(step, compasses_used)
        compasses_used = compasses_used or any(key in step for key in _COMPASSES)
        if moved is None:
            continue
        try:
            figure = run([*steps[:index], moved, *steps[index + 1 :]])
        except ConstructionError:
            continue
        if untrue(figure, claims):
            name = step["point"]
            wrong.append(
                f"the result holds only because of where {name} was placed by hand: a point "
                f"marked on a line can be anywhere on it, so find {name} where an arc cuts it"
            )
    return wrong
