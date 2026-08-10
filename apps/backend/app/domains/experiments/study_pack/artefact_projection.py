"""Project one conditioned generation result onto its two persisted views.

A condition run stores the raw research record (``ExperimentConditionRun.
generated_pack``) and the rater-visible pack (``Artefact.manifest``). Both are
pure functions of a ``ConditionedGenerationResult``, so they live here rather
than inside the runner's persistence methods: this is the seam the
condition-leakage suite drives to prove that nothing a condition forbids
re-enters downstream of generation.
"""

from __future__ import annotations

from datetime import datetime

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (
    sections_to_review_pack_manifest,
)
from app.domains.experiments.study_pack.service import ConditionedGenerationResult
from app.shared.json_types import JsonObject


def pack_payload(result: ConditionedGenerationResult) -> JsonObject:
    """The condition run's research record: the sections plus how they got there.

    Only the request's *policy* is carried, never its units: the units hold the
    condition-filtered lesson-plan context, which must not reappear in a record
    that analysis reads back per condition.
    """
    return {
        "sections": [section.model_dump(mode="json") for section in result.sections],
        "repaired": result.repaired,
        "scrubbed": result.scrubbed,
        "request_policy": result.request.policy.model_dump(mode="json"),
    }


def review_pack_manifest(
    result: ConditionedGenerationResult,
    *,
    artefact_id: str,
    plan_version_id: str,
    scope: ArtefactScope,
    student_id: str | None,
    created_at: datetime,
) -> JsonObject:
    """The rater-visible ``PostClassReviewPack`` for one condition run.

    Everything here is derived from the generated sections plus the global lesson
    identity and the objectives, which every condition is allowed. No lesson-plan
    step context reaches this shape, so an ablation baseline cannot pick up
    condition-forbidden material on the way to a rater.
    """
    units = result.request.units
    return sections_to_review_pack_manifest(
        sections=result.sections,
        artefact_id=artefact_id,
        plan_version_id=plan_version_id,
        scope=scope,
        lesson_context=result.request.lesson_context,
        created_at=created_at,
        lesson_plan_objectives=[
            {
                "lesson_objective_id": unit.lesson_objective_id,
                "objective_text": unit.objective_text,
            }
            for unit in units
        ],
        student_id=student_id,
        personalisation_bands={
            unit.lesson_objective_id: unit.objective_learner_state.mastery_band
            for unit in units
            if unit.objective_learner_state is not None
        },
    )
