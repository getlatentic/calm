"""Request-model contracts keep H1 and H2 workflows structurally distinct."""

import pytest
from condition_plan_inputs import build_request, example_plan
from pydantic import ValidationError

from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.study_pack.conditions.profiles import profile_for
from app.domains.experiments.study_pack.request.artefact import revision_pack_spec
from app.domains.experiments.study_pack.request.schemas import (
    GenerationPolicyContext,
    H1StudyPackRequest,
    H2StudyPackRequest,
    LessonContextForGeneration,
    SectionGenerationUnit,
)


def _common(hypothesis: Hypothesis) -> dict[str, object]:
    return {
        "experiment_id": "EXP-1",
        "lesson_id": "LESSON-1",
        "profile": profile_for(
            hypothesis,
            ConditionCode.C0 if hypothesis == Hypothesis.H1 else ConditionCode.P1,
        ),
        "artefact_spec": revision_pack_spec("JSS1"),
        "policy": GenerationPolicyContext(
            require_source_refs=False,
            use_only_provided_sources=False,
            preserve_lesson_objective=True,
            instruction_summary="",
        ),
        "lesson_context": LessonContextForGeneration(
            subject="Mathematics",
            grade_level="JSS1",
            topic="Fractions",
            lesson_objectives=["Add fractions"],
        ),
        "units": [
            SectionGenerationUnit(
                unit_id="objective:one",
                lesson_objective_id="one",
                objective_text="Add fractions",
            )
        ],
    }


def test_h1_rejects_h2_only_fields() -> None:
    with pytest.raises(ValidationError, match="base_pack_id"):
        H1StudyPackRequest(
            **_common(Hypothesis.H1),
            base_pack_id="PACK-1",
            focal_learner_id="LEARNER-1",
        )


def test_h2_requires_its_workflow_identifiers() -> None:
    with pytest.raises(ValidationError, match="base_pack_id"):
        H2StudyPackRequest(**_common(Hypothesis.H2))


def test_concrete_request_rejects_the_other_hypothesis() -> None:
    with pytest.raises(ValidationError, match="H1StudyPackRequest requires"):
        H1StudyPackRequest(**_common(Hypothesis.H2))

    with pytest.raises(ValidationError, match="H2StudyPackRequest requires"):
        H2StudyPackRequest(
            **_common(Hypothesis.H1),
            base_pack_id="PACK-1",
            focal_learner_id="LEARNER-1",
        )


def test_h1_and_h2_builders_return_their_concrete_request_types() -> None:
    h1 = build_request(example_plan(), profile_for(Hypothesis.H1, ConditionCode.C0))
    h2 = build_request(example_plan(), profile_for(Hypothesis.H2, ConditionCode.P1))

    assert isinstance(h1, H1StudyPackRequest)
    assert isinstance(h2, H2StudyPackRequest)
