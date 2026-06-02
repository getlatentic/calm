"""Synthetic (LLM-as-judge) rater for an experiment's blinded packets.

Research-ops tool: scores each evaluation packet's candidate study pack against the
H1/H2 rubric using an LLM judge, under several rater personas (strict / balanced /
lenient) so the ratings vary — populating evaluation_ratings end to end without human
raters, which lets the run -> rate -> analyze pipeline (and the H1/H2 statistics) run.

NOT a substitute for the expert-teacher evaluation in the thesis design — these raters
are clearly labelled "Synthetic Judge (…)" and tagged ``notes_json.synthetic = true``.

Usage:  uv run python scripts/synthetic_rate_experiment.py <EXP-id> [persona,persona,...]
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from statistics import mean

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import dspy  # noqa: E402
from sqlalchemy import select  # noqa: E402

import app.db.metadata  # noqa: E402,F401  (load ORM models in order — avoids the artefacts<->experiments import cycle)
from app.config import CONFIG  # noqa: E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.core.infrastructure.models import Artefact  # noqa: E402
from app.domains.evaluation.infrastructure.models import (  # noqa: E402
    EvaluationRater,
    EvaluationRating,
)
from app.domains.experiments.infrastructure.models import (  # noqa: E402
    EvaluationPacket,
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
)
from app.shared.ids import PublicIdPrefix, new_public_id  # noqa: E402
from app.shared.time import utc_now  # noqa: E402

# Rubric criteria (mirrors evaluation.application.service; inlined to avoid importing
# the evaluation service, which triggers the artefacts<->experiments import cycle).
H1_RUBRIC = (
    {"criterion_id": "objective_coverage", "label": "Objective coverage",
     "description": "How fully the pack covers the intended lesson objectives.",
     "scale_min": 1, "scale_max": 5},
    {"criterion_id": "scope_compliance", "label": "Scope compliance",
     "description": "Whether the pack stays within the lesson scope without drifting.",
     "scale_min": 1, "scale_max": 5},
    {"criterion_id": "textbook_factual_fidelity", "label": "Textbook factual fidelity",
     "description": "Whether explanations and examples stay faithful to the lesson basis.",
     "scale_min": 1, "scale_max": 5},
    {"criterion_id": "pedagogical_appropriateness", "label": "Pedagogical appropriateness",
     "description": "Whether the pack matches the lesson purpose and cognitive demand.",
     "scale_min": 1, "scale_max": 5},
)
H2_RUBRIC = (
    {"criterion_id": "learner_state_suitability", "label": "Learner-state suitability",
     "description": "Whether the section fits the learner-state evidence.",
     "scale_min": 1, "scale_max": 4},
    {"criterion_id": "scaffolding_or_didactical_appropriateness",
     "label": "Scaffolding appropriateness",
     "description": "Whether the level of support is well calibrated.",
     "scale_min": 1, "scale_max": 4},
    {"criterion_id": "misconception_targeted_support", "label": "Misconception-targeted support",
     "description": "Whether misconception repair is present where applicable.",
     "scale_min": 1, "scale_max": 4},
    {"criterion_id": "objective_preservation", "label": "Objective preservation",
     "description": "Whether the intended objective remains preserved relative to base.",
     "scale_min": 1, "scale_max": 4},
)

# Varied expert-mathematics-teacher rater personas (gives inter-rater variety).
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


class PackJudge(dspy.Signature):
    """Score a student review pack against a rubric as the described expert teacher-rater.

    Return ONLY a JSON object mapping each criterion_id to an integer within its scale.
    """

    persona: str = dspy.InputField(desc="the rater's disposition")
    rubric: str = dspy.InputField(desc="criteria: id, label, description, scale")
    pack_text: str = dspy.InputField(desc="the review pack content to evaluate")
    scores_json: str = dspy.OutputField(desc="JSON: {criterion_id: integer score}")


def pack_to_text(manifest: dict | None) -> str:
    """Flatten a review-pack manifest (steps -> blocks) into judge-readable text."""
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


def rubric_text(rubric: tuple[dict, ...]) -> str:
    """Render a rubric tuple as a compact text spec for the judge."""
    return "\n".join(
        f"- {c['criterion_id']} ({c['label']}, scale {c['scale_min']}-{c['scale_max']}): "
        f"{c['description']}"
        for c in rubric
    )


def parse_scores(raw: str, rubric: tuple[dict, ...]) -> dict[str, float]:
    """Parse + clamp the judge's JSON scores; fill any missing criterion at mid-scale."""
    try:
        parsed = json.loads(raw[raw.find("{") : raw.rfind("}") + 1])
    except Exception:
        parsed = {}
    scores: dict[str, float] = {}
    for c in rubric:
        lo, hi = c["scale_min"], c["scale_max"]
        value = parsed.get(c["criterion_id"])
        try:
            num = float(value)
        except (TypeError, ValueError):
            num = (lo + hi) / 2
        scores[c["criterion_id"]] = float(max(lo, min(hi, round(num))))
    return scores


async def _rater(db, persona: str) -> EvaluationRater:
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


async def main(experiment_id: str, personas: list[str]) -> None:
    judge = dspy.ChainOfThought(PackJudge)
    lm = dspy.LM(model=CONFIG.dspy_model)
    async with AsyncSessionLocal() as db:
        experiment = (
            await db.execute(select(Experiment).where(Experiment.experiment_id == experiment_id))
        ).scalar_one_or_none()
        if experiment is None:
            print(f"experiment {experiment_id} not found")
            return
        executions = (
            await db.execute(
                select(ExperimentExecution).where(
                    ExperimentExecution.experiment_db_id == experiment.id
                )
            )
        ).scalars().all()
        run_by_id: dict[str, ExperimentConditionRun] = {}
        packets: list[EvaluationPacket] = []
        for execution in executions:
            for run in (
                await db.execute(
                    select(ExperimentConditionRun).where(
                        ExperimentConditionRun.execution_db_id == execution.id
                    )
                )
            ).scalars().all():
                run_by_id[run.experiment_condition_run_id] = run
            packets += (
                await db.execute(
                    select(EvaluationPacket).where(EvaluationPacket.execution_db_id == execution.id)
                )
            ).scalars().all()

        raters = {persona: await _rater(db, persona) for persona in personas}
        created = 0
        for packet in packets:
            run = run_by_id.get(packet.primary_condition_run_id)
            if run is None or not run.artefact_id:
                continue
            artefact = (
                await db.execute(select(Artefact).where(Artefact.artefact_id == run.artefact_id))
            ).scalar_one_or_none()
            if artefact is None:
                continue
            text = pack_to_text(artefact.manifest_json)
            rubric = H1_RUBRIC if packet.hypothesis == "H1" else H2_RUBRIC
            spec = rubric_text(rubric)
            for persona, rater in raters.items():
                exists = (
                    await db.execute(
                        select(EvaluationRating).where(
                            EvaluationRating.evaluation_packet_db_id == packet.id,
                            EvaluationRating.rater_db_id == rater.id,
                        )
                    )
                ).scalar_one_or_none()
                if exists is not None:
                    continue
                with dspy.settings.context(lm=lm):
                    out = judge(persona=PERSONAS[persona], rubric=spec, pack_text=text)
                scores = parse_scores(out.scores_json, rubric)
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
                print(f"  rated {packet.packet_code} [{packet.hypothesis}] by {persona}")
        await db.commit()
        print(f"done — created {created} synthetic ratings across {len(packets)} packets")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("usage: synthetic_rate_experiment.py <EXP-id> [persona,persona,...]")
        raise SystemExit(1)
    chosen = sys.argv[2].split(",") if len(sys.argv) > 2 else list(PERSONAS.keys())
    asyncio.run(main(sys.argv[1], [p for p in chosen if p in PERSONAS]))
