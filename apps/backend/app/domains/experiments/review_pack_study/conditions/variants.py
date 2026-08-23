"""Versioned variants of the lesson-plan context, derived from the frozen conditions.

``profiles.py`` is the study's frozen definition of C0–C4 and is never edited to
try something. A diagnostic that asks "would C1 have done better with field X"
needs a C1 that differs in X alone, with a name, so that a run can say which
definition it executed and a reader can tell two C1s apart.

A variant is a named derivation applied to every condition that carries the full
lesson-plan context. Applying it to all of them at once keeps the conditions a
ladder — C2 still contains C1, C3 still contains C2 — rather than revising one
rung and leaving the rest on the old definition.

``v3`` is the identity: the conditions exactly as frozen.
"""

from __future__ import annotations

from collections.abc import Callable

from app.domains.experiments.domain.types import ConditionCode

from .policies import ConditionProfile, ContextPolicy
from .profiles import H1_CONDITION_PROFILES

Derivation = Callable[[ContextPolicy], ContextPolicy]


def _as_frozen(context: ContextPolicy) -> ContextPolicy:
    return context


def _with_activities(context: ContextPolicy) -> ContextPolicy:
    """Her activity narration beside the event labels derived from it.

    The labels are the study's coding of what she wrote; on their own they carry
    the function of a step and none of its content. This sends the source with
    its annotation, so the model is not asked to reconstruct a lesson from its
    index.
    """
    return context.model_copy(update={"include_teacher_student_activities": True})


CONTEXT_VARIANTS: dict[str, Derivation] = {
    "v3": _as_frozen,
    "v4-activities": _with_activities,
}

FROZEN_VARIANT = "v3"

_CARRIES_LESSON_PLAN = frozenset(
    {ConditionCode.C1, ConditionCode.C2, ConditionCode.C3, ConditionCode.C4}
)


def profiles_for_variant(name: str) -> dict[ConditionCode, ConditionProfile]:
    """Every H1 profile, with the variant applied to each lesson-plan condition.

    C0 passes through untouched under every variant: it carries no lesson plan,
    so there is nothing for a context variant to change, and a run that compares
    a variant C1 against C0 must be comparing against the same C0.
    """
    try:
        derive = CONTEXT_VARIANTS[name]
    except KeyError:
        raise ValueError(
            f"unknown context variant {name!r}; known: {sorted(CONTEXT_VARIANTS)}"
        ) from None
    if name == FROZEN_VARIANT:
        return dict(H1_CONDITION_PROFILES)
    out: dict[ConditionCode, ConditionProfile] = {}
    for code, profile in H1_CONDITION_PROFILES.items():
        if code in _CARRIES_LESSON_PLAN:
            profile = profile.model_copy(
                update={
                    "context": derive(profile.context),
                    "description": f"{profile.description} [context {name}]",
                }
            )
        out[code] = profile
    return out
