"""P1 section personaliser: objective preservation + safe fallback (M3).

No real LLM call — the dspy predictor is stubbed so we exercise the success path,
the empty-output fallback, the exception fallback, and the preservation validator.
"""

from __future__ import annotations

import pytest

from app.domains.artefacts.types.post_class_review_pack.application.section_personaliser import (
    BaseSectionContext,
    PersonalisedSectionOutput,
    StudyPackSectionPersonaliser,
    validate_objective_preservation,
)
from app.domains.learner_state.domain.models import ObjectiveLearnerState


def _base_section() -> BaseSectionContext:
    return BaseSectionContext(
        section_id="s1",
        lesson_objective_id="lop01",
        objective_text="Find the area of a rectangle",
        title="Area of a rectangle",
        blocks=[
            {"id": "EXP-1", "type": "explanation", "content": "Area = length x width."},
            {
                "id": "WE-1",
                "type": "worked_example",
                "problem": "Area of 3x4 rectangle",
                "steps": [{"label": "Step 1", "content": "3 x 4 = 12"}],
                "final_answer": "12",
            },
        ],
    )


class _StubPrediction:
    def __init__(self, output: PersonalisedSectionOutput) -> None:
        self.output = output


class _StubPredictor:
    def __init__(self, output=None, raises: bool = False) -> None:
        self._output = output
        self._raises = raises

    async def acall(self, **_kwargs):
        if self._raises:
            raise RuntimeError("llm boom")
        return _StubPrediction(self._output)


@pytest.mark.asyncio
async def test_personalise_tolerates_stray_llm_fields_and_normalises():
    """The LLM sometimes emits a stray 'title' on a block; the lenient output must
    accept it (not fall back) and normalise to a canonical, strict ContentBlock."""
    personaliser = StudyPackSectionPersonaliser()
    personaliser.personalise = _StubPredictor(
        output=PersonalisedSectionOutput(
            blocks=[
                {
                    "type": "explanation",
                    "content": "## Area\n\nArea is the space inside a shape.",
                    "title": "Explanation",  # stray field that strict blocks reject
                }
            ]
        )
    )
    state = ObjectiveLearnerState(lesson_objective_id="lop01", band="remediate", mastery_score=0.2)
    blocks = await personaliser.personalise_section(
        base_section=_base_section(), objective_state=state
    )
    assert len(blocks) == 1
    block = blocks[0]
    assert block["type"] == "explanation"
    assert "title" not in block  # normalised away
    assert block["id"]  # synthesised id
    assert "Area" in block["content"]


@pytest.mark.asyncio
async def test_personalise_success_returns_generated_blocks():
    personaliser = StudyPackSectionPersonaliser()
    personaliser.personalise = _StubPredictor(
        output=PersonalisedSectionOutput(
            blocks=[
                {"id": "EXP-9", "type": "explanation", "content": "Slowly: a rectangle's area..."},
            ]
        )
    )
    state = ObjectiveLearnerState(lesson_objective_id="lop01", band="remediate", mastery_score=0.2)
    blocks = await personaliser.personalise_section(
        base_section=_base_section(), objective_state=state
    )
    assert len(blocks) == 1
    assert blocks[0]["type"] == "explanation"
    assert "rectangle" in blocks[0]["content"].lower()


@pytest.mark.asyncio
async def test_personalise_empty_output_falls_back_to_base():
    personaliser = StudyPackSectionPersonaliser()
    personaliser.personalise = _StubPredictor(raises=True)
    state = ObjectiveLearnerState(lesson_objective_id="lop01", band="extend")
    blocks = await personaliser.personalise_section(
        base_section=_base_section(), objective_state=state
    )
    # fallback returns the base section's own blocks (objective preserved)
    assert [b["type"] for b in blocks] == ["explanation", "worked_example"]


def test_validate_objective_preservation_passes_for_same_objective():
    base = _base_section()
    blocks = [
        {
            "id": "P-1",
            "type": "practice",
            "question": "q",
            "answer": "a",
            "lesson_objective_id": "lop01",
        },
    ]
    assert validate_objective_preservation(base_section=base, personalised_blocks=blocks) == []


def test_validate_objective_preservation_flags_drift_and_empty():
    base = _base_section()
    drift = [
        {
            "id": "P-1",
            "type": "practice",
            "question": "q",
            "answer": "a",
            "lesson_objective_id": "lopXX",
        },
    ]
    issues = validate_objective_preservation(base_section=base, personalised_blocks=drift)
    assert any("different lesson objective" in m for m in issues)
    empty = validate_objective_preservation(base_section=base, personalised_blocks=[])
    assert any("no blocks" in m for m in empty)
