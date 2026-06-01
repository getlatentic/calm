"""Graded exit-ticket assessment: grading -> per-objective mastery -> objective-indexed
diagnostic (the input the LearnerStateService turns into bands). No LLM, no real DB."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.domains.assessments.application.assessment_items import (
    AssessmentItemsService,
)
from app.domains.assessments.application.item_generator import (
    GeneratedItem,
    GeneratedOption,
    normalise_options,
)
from app.domains.assessments.schemas import AssessmentAnswer, GradeAssessmentRequest
from app.domains.learner_state import LearnerStateService


def _item(item_id, objective_id, correct):
    return SimpleNamespace(
        id=item_id,
        lesson_objective_id=objective_id,
        correct_option=correct,
        options={"A": "a", "B": "b", "C": "c"},
        stem="q",
    )


class _Repo:
    def __init__(self, items):
        self._items = items
        self.saved_submission = None
        self.saved_responses = None

    async def get_student(self, db, student_id):
        return SimpleNamespace(student_id=student_id)

    async def list_items_for_plan(self, db, plan_version_id):
        return self._items

    async def save_item_responses(self, db, responses):
        self.saved_responses = responses

    async def save_submission(self, db, submission):
        self.saved_submission = submission
        return submission


def test_normalise_options_reletters_to_ad():
    item = GeneratedItem(
        stem="Area of a 2x3 rectangle?",
        options=[
            GeneratedOption(key="X", text="5"),
            GeneratedOption(key="Y", text="6"),
        ],
        correct_option="Y",
    )
    options, correct = normalise_options(item)
    assert options == {"A": "5", "B": "6"}
    assert correct == "B"


@pytest.mark.asyncio
async def test_grade_computes_per_objective_mastery_and_objective_indexed_results():
    items = [
        _item("i1", "lop01", "A"),
        _item("i2", "lop01", "B"),
        _item("i3", "lop02", "C"),
        _item("i4", "lop02", "A"),
    ]
    repo = _Repo(items)
    svc = AssessmentItemsService(repository=repo)
    request = GradeAssessmentRequest(
        student_id="ST-1",
        plan_version_id="LPV-1",
        answers=[
            AssessmentAnswer(item_id="i1", choice="A"),  # lop01 correct
            AssessmentAnswer(item_id="i2", choice="C"),  # lop01 wrong
            AssessmentAnswer(item_id="i3", choice="C"),  # lop02 correct
            AssessmentAnswer(item_id="i4", choice="A"),  # lop02 correct
        ],
    )
    result = await svc.grade(db=None, request=request)
    assert result.total_correct == 3 and result.total_items == 4
    by_obj = {s.lesson_objective_id: s for s in result.objective_scores}
    assert (
        by_obj["lop01"].correct == 1
        and by_obj["lop01"].total == 2
        and by_obj["lop01"].mastery == 0.5
    )
    assert (
        by_obj["lop02"].correct == 2
        and by_obj["lop02"].total == 2
        and by_obj["lop02"].mastery == 1.0
    )
    # graded item responses persisted
    assert len(repo.saved_responses) == 4
    assert sum(1 for r in repo.saved_responses if r.is_correct) == 3
    # the persisted submission is objective-indexed -> feeds LearnerStateService bands
    results_json = repo.saved_submission.results_json
    assert results_json["source"] == "graded_exit_ticket"
    state = LearnerStateService().build(
        student_id="ST-1",
        student_profile=SimpleNamespace(
            language_level=None, pace_preference=None, time_budget_minutes=None
        ),
        diagnostic_results=results_json,
    )
    bands = {s.lesson_objective_id: s.band for s in state.objective_states}
    assert bands["lop01"] == "reinforce"  # 0.50
    assert bands["lop02"] == "extend"  # 1.0
