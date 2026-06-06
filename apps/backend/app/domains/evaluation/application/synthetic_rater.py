"""Synthetic LLM-as-judge rater — shared core for the CLI script + browser Celery task.

Scores each blinded packet's candidate pack against the H1/H2 rubric under several
expert-mathematics-teacher personas (for inter-rater variety), persisting clearly
labelled synthetic evaluation_ratings. Not a substitute for the expert-teacher
evaluation in the thesis design.
"""

from __future__ import annotations

import json
from collections.abc import Callable
from statistics import mean

import dspy
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.evaluation.infrastructure.models import (
    EvaluationPacket,
    EvaluationRater,
    EvaluationRating,
)
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
)
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

PERSONAS: dict[str, str] = {
    "veteran_examiner": (
        "a veteran NERDC mathematics examiner — exacting about curriculum coverage, "
        "correctness, and staying on scope; reserves top marks for excellent work"
    ),
    "constructivist": (
        "a constructivist mathematics educator who prizes conceptual understanding, "
        "clear scaffolding, and building from what the learner already knows"
    ),
    "exam_coach": (
        "an exam-focused mathematics tutor who values worked examples, practice, and "
        "efficient, unambiguous explanations students can apply under test conditions"
    ),
    "remediation_specialist": (
        "a remedial-mathematics specialist attuned to misconceptions and the right level "
        "of support for struggling learners; generous when support is well targeted"
    ),
}

H1_RUBRIC = (
    ("objective_curriculum_alignment", "Objective and curriculum alignment", 1, 5),
    ("taught_lesson_alignment", "Taught-lesson alignment", 1, 5),
    ("scope_conceptual_correctness", "Scope and conceptual correctness", 1, 5),
    ("clarity_usefulness", "Student-facing clarity and usefulness", 1, 5),
)
H2_RUBRIC = (
    ("learner_state_suitability", "Learner-state suitability", 1, 5),
    ("scaffolding_appropriateness", "Scaffolding appropriateness", 1, 5),
    ("challenge_calibration", "Challenge calibration", 1, 5),
    ("misconception_support", "Misconception support", 1, 5),
    ("objective_preservation", "Objective preservation", 1, 5),
)

ProgressFn = Callable[[JsonObject], None]


def _emit(on_progress: ProgressFn | None, event: JsonObject) -> None:
    if on_progress is not None:
        on_progress(event)


class PackJudge(dspy.Signature):
    """Score a student review pack against a rubric as the described expert teacher-rater.
    Return ONLY a JSON object mapping each criterion_id to an integer within its scale."""

    persona: str = dspy.InputField(desc="the rater's disposition")
    rubric: str = dspy.InputField(desc="criteria: id, label, scale")
    pack_text: str = dspy.InputField(desc="the review pack content to evaluate")
    scores_json: str = dspy.OutputField(desc="JSON: {criterion_id: integer score}")


def _pack_text(manifest: object) -> str:
    if not isinstance(manifest, dict):
        return ""
    parts: list[str] = []
    for step in manifest.get("steps") or []:
        if isinstance(step, dict):
            if step.get("title"):
                parts.append(str(step["title"]))
            for block in step.get("blocks") or []:
                if isinstance(block, dict) and block.get("content"):
                    parts.append(str(block["content"]))
    return "\n\n".join(parts)[:6000]


def _rubric_text(rubric: tuple) -> str:
    return "\n".join(f"- {cid} ({label}, scale {lo}-{hi})" for cid, label, lo, hi in rubric)


def _parse_scores(raw: str, rubric: tuple) -> dict[str, float]:
    try:
        parsed = json.loads(raw[raw.find("{") : raw.rfind("}") + 1])
    except json.JSONDecodeError:
        parsed = {}
    scores: dict[str, float] = {}
    for cid, _label, lo, hi in rubric:
        try:
            num = float(parsed.get(cid))
        except (TypeError, ValueError):
            num = (lo + hi) / 2
        scores[cid] = float(max(lo, min(hi, round(num))))
    return scores


async def _rater(db: AsyncSession, persona: str) -> EvaluationRater:
    name = f"Synthetic Judge — {persona}"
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


class SyntheticRatingResult(BaseModel):
    """Completion summary for a synthetic packet-rating run."""

    created: int
    packets: int
    personas: list[str]


async def rate_experiment(
    db: AsyncSession,
    *,
    experiment_id: str,
    personas: list[str] | None = None,
    on_progress: ProgressFn | None = None,
) -> JsonObject:
    """Synthetically rate every packet of an experiment under each persona."""
    judge = dspy.ChainOfThought(PackJudge)
    lm = dspy.LM(model=CONFIG.dspy_model)
    chosen = [p for p in (personas or list(PERSONAS)) if p in PERSONAS]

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
    run_by_id: dict[str, ExperimentConditionRun] = {}
    packets: list[EvaluationPacket] = []
    for execution in executions:
        for run in (
            (
                await db.execute(
                    select(ExperimentConditionRun).where(
                        ExperimentConditionRun.execution_db_id == execution.id
                    )
                )
            )
            .scalars()
            .all()
        ):
            run_by_id[run.experiment_condition_run_id] = run
        packets += (
            (
                await db.execute(
                    select(EvaluationPacket).where(EvaluationPacket.execution_db_id == execution.id)
                )
            )
            .scalars()
            .all()
        )

    raters = {persona: await _rater(db, persona) for persona in chosen}
    total = len(packets) * len(chosen)
    _emit(
        on_progress,
        {
            "type": "start",
            "phase": "ratings",
            "done": 0,
            "total": total,
            "message": f"Expert raters scoring {len(packets)} packs × {len(chosen)} personas…",
        },
    )
    created = 0
    done = 0
    for packet in packets:
        condition_run = run_by_id.get(packet.primary_condition_run_id)
        if condition_run is None or not condition_run.artefact_id:
            continue
        artefact = (
            await db.execute(
                select(Artefact).where(Artefact.artefact_id == condition_run.artefact_id)
            )
        ).scalar_one_or_none()
        if artefact is None:
            continue
        text = _pack_text(artefact.manifest_json)
        rubric = H1_RUBRIC if packet.hypothesis == "H1" else H2_RUBRIC
        spec = _rubric_text(rubric)
        for persona, rater in raters.items():
            done += 1
            exists = (
                await db.execute(
                    select(EvaluationRating).where(
                        EvaluationRating.evaluation_packet_db_id == packet.id,
                        EvaluationRating.rater_db_id == rater.id,
                    )
                )
            ).scalar_one_or_none()
            if exists is not None:
                _emit(
                    on_progress,
                    {
                        "type": "progress",
                        "phase": "ratings",
                        "done": done,
                        "total": total,
                        "message": f"{packet.hypothesis} · {persona} (cached)",
                    },
                )
                continue
            with dspy.settings.context(lm=lm):
                out = judge(persona=PERSONAS[persona], rubric=spec, pack_text=text)
            scores = _parse_scores(out.scores_json, rubric)
            db.add(
                EvaluationRating(
                    rating_id=new_public_id(PublicIdPrefix.EVALUATION_RATING),
                    evaluation_packet_db_id=packet.id,
                    rater_db_id=rater.id,
                    hypothesis=packet.hypothesis,
                    overall_score=round(mean(scores.values()), 3),
                    rubric_scores_json=scores,
                    notes_json={"synthetic": True, "persona": persona},
                    created_at=utc_now(),
                    updated_at=utc_now(),
                    submitted_at=utc_now(),
                )
            )
            created += 1
            _emit(
                on_progress,
                {
                    "type": "progress",
                    "phase": "ratings",
                    "done": done,
                    "total": total,
                    "message": f"{packet.hypothesis} · {persona}: "
                    f"{round(mean(scores.values()), 2)}",
                },
            )
    await db.commit()
    _emit(
        on_progress,
        {
            "type": "done",
            "phase": "ratings",
            "done": done,
            "total": total,
            "message": f"{created} synthetic ratings across {len(packets)} packs",
        },
    )
    return SyntheticRatingResult(created=created, packets=len(packets), personas=chosen).model_dump(
        mode="json"
    )
