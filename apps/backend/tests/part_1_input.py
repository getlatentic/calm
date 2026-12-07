"""Part 1's own input, and the request Part 1 built from an input, for tests to compare against."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note.request.base.builder import (
    BaseReviewPackRequestBuilder,
)
from calm.revision_note.request.sources import (
    LessonSources,
)
from calm_study.design.conditions.variants import profiles_for_variant
from calm_study.design.types import ConditionCode
from calm_study.h1_condition_eval.note_editorial import clean_plan
from calm_study.paths import eval_set_path

from app.config import BACKEND_DIR
from app.infra.datasets import MIRROR
from tests.fetched_data import skip_module_without_fetched_inputs

# Importing this module reads Part 1's run, so a test module that imports it skips with it.
skip_module_without_fetched_inputs()

#: Where the fetch keeps the published datasets.
RELEASE = BACKEND_DIR / MIRROR

PART_1 = Path("research/h1_condition_eval/runs/c0c3-prism-objective")
RUN = json.loads((PART_1 / "run.json").read_text(encoding="utf-8"))["arm"]
CONDITIONS = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)


def part_1_request(plan: dict[str, Any], condition: ConditionCode) -> Any:
    """Part 1's request construction, as `calm_study.h1_condition_eval.execution` makes it."""
    view = SessionPlanView.model_validate(plan)
    return BaseReviewPackRequestBuilder(figures=RUN["figures"]).build(
        session_plan=view,
        policy=profiles_for_variant(RUN["context_variant"])[condition].generation_policy(),
        sources=LessonSources.unresolved(view.references),
    )


def part_1_inputs() -> dict[str, dict[str, Any]]:
    cases = json.loads(eval_set_path().read_text(encoding="utf-8"))["cases"]
    return {
        case["lesson"]: clean_plan({**case["plan"], "lesson_key": case["lesson"]})[0]
        for case in cases
    }
