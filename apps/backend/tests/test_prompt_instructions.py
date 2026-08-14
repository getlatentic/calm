"""The rules that must reach the model, asserted on the rendered prompt.

A signature docstring is prompt text, so deleting a sentence from one changes
what every run is told and nothing else moves — no schema shifts, no type
breaks, no test fails unless a test reads the prompt. The rules below are the
load-bearing ones: each is either the manipulation itself, a blinding
requirement, or a rule added after a specific failure.

Rendering goes through the same input mappers the generator calls, so this reads
the prompt a run produces rather than one assembled here.
"""

from __future__ import annotations

import dspy
import pytest
from condition_plan_inputs import build_request, example_plan

from app.domains.artefacts.types.post_class_review_pack.application.request.schemas import (
    ObjectiveLearnerState,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.schemas import (
    ReviewPackSection,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.contracts.personalise_section import (  # noqa: E501
    SectionPersonalisation,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.contracts.repair_section import (  # noqa: E501
    RepairSection,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.contracts.write_section import (  # noqa: E501
    LESSON_PLAN_FIELD_CONTRACT,
    WriteSection,
    signature_for,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.prompt_projection import (  # noqa: E501
    personalise_inputs,
    repair_inputs,
    shared_inputs,
)
from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.review_pack_study.conditions.profiles import profile_for

# Each rule, and why removing it would matter. The reason is the point: a rule
# with no consequence does not belong here, and one with a consequence must not
# be deletable in silence.
GENERATION_RULES = (
    (
        "Use ONLY the context given in the inputs",
        "the ablation IS what each condition is given; free recall dissolves it",
    ),
    (
        "ground every claim in it",
        "the C1->C2 manipulation is grounding, not the mere presence of evidence",
    ),
    (
        "never mentions where any of it came from",
        "provenance talk in the prose reaches the rater and names the condition",
    ),
    ("Preserve the given lesson objective", "the objective is the section's scope"),
)

# P1's own rules. The band policy said "easier practice" from the start, but the
# OUTPUT instruction named only blocks — so the model adapted the prose and
# handed the base's questions back word for word, on two independent live draws.
PERSONALISE_RULES = (
    (
        "Return the practice too",
        "the band prescribes the practice as much as the prose; blocks-only "
        "personalisation delivers half the manipulation H2 measures",
    ),
    (
        "easier questions than the base",
        "what remediate MEANS for practice; without it the band is prose-only advice",
    ),
    (
        "Return every block of the base section",
        "a personalised section that drops content is not the same section",
    ),
    (
        "never present problems you wrote as coming from the textbook",
        "P1 authors new items, and attributing them invents provenance",
    ),
)

REPAIR_RULES = (
    (
        "SMALLEST edit",
        "a repair that rewrites freely is a regeneration, and C3's contrast is the repair",
    ),
    (
        "must not appear in the repaired section",
        "a repair that leaves the quoted phrase has not repaired anything",
    ),
    (
        "Never add new claims about where content came from",
        "repair is where invented provenance was observed entering",
    ),
    ("Keep the same lesson objective", "a repair may not change what the section teaches"),
)


def _prose(messages: list[dict]) -> str:
    """The rendered prompt, whitespace-normalised — docstrings wrap across lines."""
    return " ".join("\n".join(str(message["content"]) for message in messages).split())


def _generate_prompt(code: ConditionCode) -> str:
    request = build_request(example_plan(), profile_for(Hypothesis.H1, code))
    return _prose(
        dspy.ChatAdapter().format(
            WriteSection,
            demos=[],
            inputs=shared_inputs(request=request, unit=request.units[0]),
        )
    )


def _personalise_prompt() -> str:
    request = build_request(example_plan(), profile_for(Hypothesis.H2, ConditionCode.P1))
    unit = request.units[0]
    base = ReviewPackSection(
        section_id=unit.unit_id,
        title="t",
        lesson_objective_id=unit.lesson_objective_id,
        blocks=[],
    )
    return _prose(
        dspy.ChatAdapter().format(
            SectionPersonalisation,
            demos=[],
            inputs=personalise_inputs(
                request=request,
                unit=unit,
                base_section=base,
                learner_state=ObjectiveLearnerState(
                    lesson_objective_id=unit.lesson_objective_id, mastery_band="remediate"
                ),
            ),
        )
    )


def _repair_prompt() -> str:
    request = build_request(example_plan(), profile_for(Hypothesis.H1, ConditionCode.C3))
    unit = request.units[0]
    failed = ReviewPackSection(
        section_id=unit.unit_id, title="t", lesson_objective_id=unit.lesson_objective_id, blocks=[]
    )
    return _prose(
        dspy.ChatAdapter().format(
            RepairSection,
            demos=[],
            inputs=repair_inputs(
                request=request, unit=unit, failed_section=failed, issues=["scope_compliance: x"]
            ),
        )
    )


@pytest.mark.parametrize(("rule", "why"), GENERATION_RULES, ids=lambda value: value[:28])
@pytest.mark.parametrize("code", [ConditionCode.C0, ConditionCode.C1, ConditionCode.C3])
def test_the_generation_rules_reach_every_condition(
    code: ConditionCode, rule: str, why: str
) -> None:
    """Every arm is told the same rules — a rule that varies IS a manipulation."""
    assert rule in _generate_prompt(code), f"{code.value} was not told {rule!r}: {why}"


@pytest.mark.parametrize(("rule", "why"), PERSONALISE_RULES, ids=lambda value: value[:28])
def test_the_personalise_rules_reach_the_model(rule: str, why: str) -> None:
    assert rule in _personalise_prompt(), f"the personalise prompt omits {rule!r}: {why}"


@pytest.mark.parametrize(("rule", "why"), REPAIR_RULES, ids=lambda value: value[:28])
def test_the_repair_rules_reach_the_model(rule: str, why: str) -> None:
    assert rule in _repair_prompt(), f"the repair prompt omits {rule!r}: {why}"


def test_the_lesson_plan_codebook_is_identical_across_signatures() -> None:
    """What the model is told a plan field MEANS must not vary by condition.

    The shared signature and every per-level one append the same contract for
    that reason. If they drifted apart, two arms would read the same field under
    different definitions and the difference would look like a treatment effect.
    """
    marker = " ".join(LESSON_PLAN_FIELD_CONTRACT.split()).split(".")[0]
    leveled = {
        signature_for(profile_for(Hypothesis.H1, code))
        for code in (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)
    }
    codebooks = {}
    for signature in (WriteSection, *leveled):
        rendered = " ".join(str(signature.instructions).split())
        assert marker in rendered, f"{signature.__name__} does not carry the codebook"
        # Compared to EACH OTHER, not to the constant: asserting every signature
        # matches the constant moves with the constant, so a codebook edit would
        # satisfy the test while changing what every arm is told.
        codebooks[signature.__name__] = rendered[rendered.index(marker) :]
    assert len(set(codebooks.values())) == 1, (
        f"the codebook differs between signatures: {sorted(codebooks)}"
    )


def test_the_two_h1a_arms_are_told_the_same_thing() -> None:
    """C0 and C1 differ in what they are GIVEN, never in what they are asked.

    Compared on instructions rather than the whole prompt: the inputs differ by
    design, and that difference is the experiment.
    """
    c0, c1 = (
        signature_for(profile_for(Hypothesis.H1, code))
        for code in (ConditionCode.C0, ConditionCode.C1)
    )
    assert " ".join(str(c0.instructions).split()) == " ".join(str(c1.instructions).split())
