"""Synthetic source-grounding auditor — a DSPy proxy for the human audit (dev/demo).

Builds audit items for an experiment (idempotent) then scores each on the four
source-grounding criteria (0/1/2). Ratings are stored as ``EvaluationAuditRating`` with
``notes_json.synthetic == true`` so they are clearly separable from real audit ratings —
the protocol treats LLM-as-judge as a secondary check only.
"""

from __future__ import annotations

import json
from collections.abc import Callable

import dspy
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.evaluation.application.audit_service import AuditApplicationService
from app.domains.evaluation.application.constants import _SOURCE_AUDIT_CRITERION_IDS
from app.domains.evaluation.infrastructure.models import (
    EvaluationAuditItem,
    EvaluationAuditRating,
    EvaluationRater,
)
from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

ProgressFn = Callable[[JsonObject], None]


class SourceAuditJudge(dspy.Signature):
    """Score whether a cited textbook source supports a generated excerpt.

    Return ONLY a JSON object mapping each of source_relevance, support_sufficiency,
    faithfulness, scope_correctness to an integer 0 (fail), 1 (partial), or 2 (pass)."""

    lesson_objective: str = dspy.InputField(desc="the lesson objective being taught")
    generated_excerpt: str = dspy.InputField(desc="the generated text under audit")
    cited_source: str = dspy.InputField(desc="the cited textbook source snippet")
    scope_boundary: str = dspy.InputField(desc="the approved lesson/topic scope")
    scores_json: str = dspy.OutputField(desc="JSON: {criterion_id: 0|1|2}")


def _coerce_score(value: object) -> int:
    if isinstance(value, bool):
        return 1
    if isinstance(value, (int, float)):
        return int(value)
    if isinstance(value, str):
        try:
            return int(value.strip())
        except ValueError:
            return 1
    return 1


def _parse(raw: str) -> dict[str, int]:
    try:
        parsed = json.loads(raw[raw.find("{") : raw.rfind("}") + 1])
    except (ValueError, TypeError):
        parsed = {}
    data = parsed if isinstance(parsed, dict) else {}
    return {
        criterion_id: max(0, min(2, _coerce_score(data.get(criterion_id))))
        for criterion_id in _SOURCE_AUDIT_CRITERION_IDS
    }


async def _auditor(db: AsyncSession) -> EvaluationRater:
    name = "Synthetic Source Auditor"
    found = (
        await db.execute(select(EvaluationRater).where(EvaluationRater.display_name == name))
    ).scalar_one_or_none()
    if found is not None:
        return found
    rater = EvaluationRater(
        rater_id=new_public_id(PublicIdPrefix.EVALUATION_RATER),
        display_name=name,
        created_at=utc_now(),
        updated_at=utc_now(),
    )
    db.add(rater)
    await db.flush()
    return rater


async def audit_experiment(
    db: AsyncSession,
    *,
    experiment_id: str,
    on_progress: ProgressFn | None = None,
) -> JsonObject:
    """Build (if needed) and synthetically score every source-audit item of an experiment."""
    service = AuditApplicationService()
    await service.build_source_audit_items(db=db, experiment_id=experiment_id)

    experiment = (
        await db.execute(select(Experiment).where(Experiment.experiment_id == experiment_id))
    ).scalar_one_or_none()
    if experiment is None:
        return {"created": 0, "note": "experiment not found"}
    executions = (
        (
            await db.execute(
                select(ExperimentExecution).where(
                    ExperimentExecution.experiment_db_id == experiment.id
                )
            )
        )
        .scalars()
        .all()
    )
    items = (
        (
            await db.execute(
                select(EvaluationAuditItem).where(
                    EvaluationAuditItem.execution_db_id.in_([e.id for e in executions])
                )
            )
        )
        .scalars()
        .all()
        if executions
        else []
    )

    rater = await _auditor(db)
    judge = dspy.ChainOfThought(SourceAuditJudge)
    lm = dspy.LM(model=CONFIG.dspy_model)
    created = 0
    total = len(items)
    if on_progress:
        on_progress({"type": "start", "phase": "source_audit", "done": 0, "total": total})
    for done, item in enumerate(items, start=1):
        exists = (
            await db.execute(
                select(EvaluationAuditRating).where(
                    EvaluationAuditRating.audit_item_db_id == item.id,
                    EvaluationAuditRating.rater_db_id == rater.id,
                )
            )
        ).scalar_one_or_none()
        if exists is not None:
            continue
        with dspy.settings.context(lm=lm):
            out = judge(
                lesson_objective=item.objective_text or item.lesson_objective_id or "",
                generated_excerpt=item.generated_excerpt,
                cited_source=item.source_excerpt or "(source snippet unavailable)",
                scope_boundary=item.scope_boundary or "",
            )
        scores = _parse(out.scores_json)
        composite = round(sum(scores.values()) / len(scores), 3)
        db.add(
            EvaluationAuditRating(
                rating_id=new_public_id(PublicIdPrefix.EVALUATION_AUDIT_RATING),
                audit_item_db_id=item.id,
                rater_db_id=rater.id,
                source_grounding_score=composite,
                notes_json={"synthetic": True},
                created_at=utc_now(),
                updated_at=utc_now(),
                submitted_at=utc_now(),
                **scores,
            )
        )
        created += 1
        if on_progress:
            on_progress({"type": "progress", "phase": "source_audit", "done": done, "total": total})
    await db.commit()
    if on_progress:
        on_progress({"type": "done", "phase": "source_audit", "done": total, "total": total})
    return {"created": created, "items": total}
