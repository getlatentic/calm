"""What a profile declares must survive into the rules the model is given.

The leakage suites prove the request carries the right lesson-plan slices. This
proves the other half of the manipulation: the instruction text that travels
with them, the derived personalisation properties consumers branch on, and the
immutability of the registry itself. A condition whose payload is right but
whose instruction belongs to a different condition is still a broken condition.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.study_pack.profiles import (
    ConditionProfile,
    condition_codes,
    profile_for,
)
from app.domains.experiments.study_pack.request_builder import StudyPackConditionRequestBuilder

# Each instruction sentence, and the profile question that decides whether the
# model is told it. Read off the profile so a registry edit moves the
# expectation with it.
INSTRUCTIONS: tuple[tuple[str, str], ...] = (
    ("Generate the section from the lesson objective only.", "objective_unit"),
    ("Generate the section from the provided lesson-plan step context.", "step_unit"),
    ("Ground every claim in the provided textbook evidence.", "retrieval"),
    ("Cite the source_ref of each evidence item you use.", "source_refs"),
    ("Use only the provided evidence; do not invent sources.", "only_provided"),
    (
        "Adapt the base section to the learner state while preserving the objective.",
        "personalises",
    ),
)

PROFILE_MODELS = ("context", "retrieval", "validation", "teacher_validation", "personalisation")


def _all_profiles() -> list[ConditionProfile]:
    return [
        profile_for(hypothesis, code)
        for hypothesis in (Hypothesis.H1, Hypothesis.H2)
        for code in condition_codes(hypothesis)
    ]


def _expects(profile: ConditionProfile, rule: str) -> bool:
    objective_unit = profile.context.generation_unit == "objective"
    return {
        "objective_unit": objective_unit,
        "step_unit": not objective_unit,
        "retrieval": profile.retrieval.enabled,
        "source_refs": profile.retrieval.enabled and profile.retrieval.require_source_refs,
        "only_provided": profile.retrieval.enabled and profile.retrieval.use_only_provided_sources,
        "personalises": profile.personalisation.adapts_to_learner_state,
    }[rule]


@pytest.mark.parametrize("profile", _all_profiles(), ids=lambda p: p.condition_code.value)
def test_instruction_summary_states_exactly_this_condition_rules(
    profile: ConditionProfile,
) -> None:
    """The in-prompt rules must match the payload the same profile produced.

    An inverted branch here hands C0 the lesson-plan instruction and C1-C3 the
    objective-only one while every request assertion still passes — a
    condition inversion that is invisible outside the prompt text.
    """
    summary = StudyPackConditionRequestBuilder()._build_policy(profile).instruction_summary
    for sentence, rule in INSTRUCTIONS:
        assert (sentence in summary) is _expects(profile, rule), (
            f"{profile.condition_code.value}: {sentence!r} should "
            f"{'be' if _expects(profile, rule) else 'not be'} in {summary!r}"
        )


def test_personalisation_properties_are_not_interchangeable() -> None:
    """P0 reuses the base; P1 adapts it. Consumers branch on these, not the mode."""
    p0 = profile_for(Hypothesis.H2, ConditionCode.P0).personalisation
    p1 = profile_for(Hypothesis.H2, ConditionCode.P1).personalisation
    assert p0.reuses_base_sections is True
    assert p0.adapts_to_learner_state is False
    assert p1.reuses_base_sections is False
    assert p1.adapts_to_learner_state is True


def test_p1_declares_retry_and_objective_preservation() -> None:
    """P1's two silent guarantees: a failed pack is repaired, the objective is kept."""
    p1 = profile_for(Hypothesis.H2, ConditionCode.P1)
    assert p1.validation.enabled is True
    assert p1.validation.retry_on_failure is True
    assert p1.personalisation.preserve_base_objectives is True
    policy = StudyPackConditionRequestBuilder()._build_policy(p1)
    assert policy.preserve_lesson_objective is True


@pytest.mark.parametrize("profile", _all_profiles(), ids=lambda p: p.condition_code.value)
@pytest.mark.parametrize("model_name", PROFILE_MODELS)
def test_condition_profiles_cannot_be_mutated_at_runtime(
    profile: ConditionProfile, model_name: str
) -> None:
    """Profiles are module-level singletons shared by every run in the process.

    One in-place write would redefine a condition for every later run in that
    worker, and the persisted ``condition_profile`` would record the change as
    though it had always been so.
    """
    policy = getattr(profile, model_name)
    field = next(iter(type(policy).model_fields))
    with pytest.raises(ValidationError):
        setattr(policy, field, None)
