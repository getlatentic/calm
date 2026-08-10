"""The leak map: which plan slice each condition may see, and how to detect it.

Every field-distinguishable slice of a lesson plan is stamped with a unique
token before the plan reaches the request builder (``condition_plan_inputs``
does the stamping), so "did this condition see that slice?" is a substring
search rather than an eyeball diff.

Each canary class names the ``ContextPolicy`` field that governs it and derives
its expectation from the ``ConditionProfile`` under test. Editing a profile
therefore re-points every expectation automatically, and adding a policy field
fails ``test_every_context_policy_field_has_a_canary_class`` until it is mapped
here — the profile cannot quietly stop describing the condition it configures.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import StudyPackGenerationRequest

# Canary token per plan slice. No token may contain another (pinned by a test),
# so a substring hit identifies exactly one class.
GLOBAL = "CNRYGLOBALCTX"
OBJECTIVE = "CNRYOBJECTIVE"
STEP_TITLE = "CNRYSTEPTITLE"
STEP_CONTENT = "CNRYSTEPBODY"
STEP_STRUCTURE = "CNRYINSTRTYPE"
TEACHER_ACTIVITY = "CNRYTEACHERACT"
STUDENT_ACTIVITY = "CNRYSTUDENTACT"
MATERIAL = "CNRYMATERIAL"
ASSESSMENT = "CNRYASSESSPOINT"
REFERENCE = "CNRYREFERENCE"
FIGURE = "CNRYFIGURE"
BLOCK_ASIDE = "CNRYBLOCKASIDE"
NON_CORE = "CNRYNONCORE"
NON_CORE_TITLE = "CNRYNCTITLE"
STEP_ID = "CNRYSTEPID"
PLAN_ASIDE = "CNRYPLANASIDE"

# Integer slices cannot carry a text token, so they carry sentinel values that
# appear nowhere else in a generated plan.
WEEK_SENTINEL = 7201
CORE_MINUTES = (6101, 6102, 6103)
NON_CORE_MINUTES = (6301, 6302)

# The ContextPolicy fields that gate lesson-plan step prose. The H2
# personalisation path must carry none of these.
STEP_PROSE_GATES = frozenset(
    {
        "include_step_title",
        "include_step_content",
        "include_lesson_step_structure",
        "include_timing",
        "include_teacher_student_activities",
    }
)

Probe = Literal["request", "lesson_context"]


@dataclass(frozen=True)
class CanaryClass:
    """One field-distinguishable slice of the plan, and who is allowed to see it."""

    name: str
    needles: tuple[str, ...]
    allows: Callable[[ConditionProfile], bool]
    # The ContextPolicy field governing this slice, when a context flag governs it.
    gate: str | None = None
    probe: Probe = "request"
    note: str = ""

    def expected(self, profile: ConditionProfile) -> bool:
        """Whether this slice must appear in the request the profile produces."""
        return self.allows(profile)

    def found_in(self, text: str) -> bool:
        """Whether any of this class's tokens appears in a serialised payload."""
        return any(needle in text for needle in self.needles)


def _never(profile: ConditionProfile) -> bool:
    del profile
    return False


def _generates_per_step(profile: ConditionProfile) -> bool:
    return profile.context.generation_unit == "lesson_step"


def _provides_evidence_items(profile: ConditionProfile) -> bool:
    retrieval = profile.retrieval
    return retrieval.provides_evidence and retrieval.max_evidence_items_per_unit > 0


def _provides_step_figures(profile: ConditionProfile) -> bool:
    # Figures ride the retrieval gate but are carried off lesson-plan steps, so
    # an objective-unit condition has nowhere to carry them from.
    return _generates_per_step(profile) and profile.retrieval.provides_evidence


def _carries_step_title(profile: ConditionProfile) -> bool:
    """A core step's title: from its own unit, or from the plan outline."""
    context = profile.context
    return (_generates_per_step(profile) and context.include_step_title) or (
        context.include_lesson_plan_outline
    )


def _carries_plan_outline(profile: ConditionProfile) -> bool:
    return profile.context.include_lesson_plan_outline


def _context_gated(
    name: str,
    needles: tuple[str, ...],
    gate: str,
    *,
    probe: Probe = "request",
    step_scoped: bool = False,
    note: str = "",
) -> CanaryClass:
    def allows(profile: ConditionProfile) -> bool:
        if step_scoped and not _generates_per_step(profile):
            return False
        return bool(getattr(profile.context, gate))

    return CanaryClass(
        name=name,
        needles=needles,
        allows=allows,
        gate=gate,
        probe=probe,
        note=note,
    )


_NO_PLAN_SOURCE = (
    "No condition carries this: the request builder has no source for it. "
    "The unit-level field it would fill is never populated, so any condition "
    "claiming it would be claiming a slice the model never sees."
)

CANARY_CLASSES: tuple[CanaryClass, ...] = (
    _context_gated(
        "global_lesson_context",
        (GLOBAL, str(WEEK_SENTINEL)),
        "include_global_lesson_context",
    ),
    # The unit's own objective is the generation target under every condition,
    # so this class is judged on the shared lesson context alone.
    _context_gated(
        "lesson_objectives",
        (OBJECTIVE,),
        "include_lesson_objectives",
        probe="lesson_context",
    ),
    CanaryClass(
        name="step_title",
        needles=(STEP_TITLE,),
        allows=_carries_step_title,
        gate="include_step_title",
    ),
    CanaryClass(
        name="non_core_step_title",
        needles=(NON_CORE_TITLE,),
        allows=_carries_plan_outline,
        gate="include_lesson_plan_outline",
        note=(
            "The outline names every step, so a non-core step's TITLE is "
            "carried; its content, activities and timing are not."
        ),
    ),
    _context_gated("step_content", (STEP_CONTENT,), "include_step_content", step_scoped=True),
    _context_gated(
        "step_structure", (STEP_STRUCTURE,), "include_lesson_step_structure", step_scoped=True
    ),
    _context_gated(
        "step_timing",
        tuple(str(value) for value in CORE_MINUTES),
        "include_timing",
        step_scoped=True,
    ),
    _context_gated(
        "teacher_activities",
        (TEACHER_ACTIVITY,),
        "include_teacher_student_activities",
        step_scoped=True,
    ),
    _context_gated(
        "student_activities",
        (STUDENT_ACTIVITY,),
        "include_teacher_student_activities",
        step_scoped=True,
    ),
    CanaryClass(name="materials", needles=(MATERIAL,), allows=_never, note=_NO_PLAN_SOURCE),
    CanaryClass(
        name="assessment_points",
        needles=(ASSESSMENT,),
        allows=_never,
        note=f"{_NO_PLAN_SOURCE} SessionPlanView drops the plan's assessments entirely.",
    ),
    CanaryClass(
        name="step_identity",
        needles=(STEP_ID,),
        allows=_generates_per_step,
        gate="generation_unit",
        note="The step id IS the unit's identity when the unit is a step.",
    ),
    CanaryClass(name="source_evidence", needles=(REFERENCE,), allows=_provides_evidence_items),
    CanaryClass(name="grounded_figures", needles=(FIGURE,), allows=_provides_step_figures),
    CanaryClass(name="block_asides", needles=(BLOCK_ASIDE,), allows=_never),
    CanaryClass(
        name="non_core_steps",
        needles=(NON_CORE, *(str(value) for value in NON_CORE_MINUTES)),
        allows=_never,
    ),
    CanaryClass(name="plan_asides", needles=(PLAN_ASIDE,), allows=_never),
)


def request_probe(request: StudyPackGenerationRequest, probe: Probe) -> str:
    """The serialised slice of the request a canary class is judged on."""
    if probe == "lesson_context":
        return request.lesson_context.model_dump_json()
    return request.model_dump_json()
