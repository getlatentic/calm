"""Run P0 and P1 for every transcribed learner, over the judged base packs.

P0 is the base pack unchanged — the C3 artefact from the clean-harness ladder run,
reused rather than regenerated, so the H2 base is a condition-run artefact with its
own judgments behind it. P1 personalises that same pack for one learner through the
production pipeline (`build_review_pack_personaliser`), with the learner's state
derived from their marked script and nothing else.

The run directory is written under this package and is NOT tracked: every artefact
embeds learner evidence, and minors' data stays out of git even under anonymous codes.

    uv run python -m experiments.h2_personalisation_eval.runner --label h2-deepseek-native
"""

from __future__ import annotations

import argparse
import ast
import asyncio
import json
from pathlib import Path

import dspy
from dotenv import load_dotenv

from app.domains.artefacts.types.post_class_review_pack.application.request.sources import (
    LessonSources,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.schemas import (
    ReviewPackSection,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.generation_wiring import (
    build_review_pack_personaliser,
)
from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.review_pack_study.conditions.profiles import profile_for
from app.infra.dspy_lm import set_model_override, set_sampling_override, transport_for
from app.shared.session_plan_view import SessionPlanView
from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.note_editorial import clean_plan
from experiments.h2_personalisation_eval.learner_states import states_for
from experiments.h2_personalisation_eval.students import LESSONS, load

HERE = Path(__file__).resolve().parent
RUNS = HERE / "runs"
H1_RUNS = HERE.parent / "h1_condition_eval" / "runs"

#: Where the base packs come from: the judged C3 packs of the clean-harness ladder.
#: Moved to `c0c3-prism-objective` on 2026-08-25 — the same arm re-run over the corrected
#: eval set, so `t3-w05`'s base is built from an objective that names the prism its note
#: teaches. The other five lessons' inputs are byte-identical between the two runs.
#:
#: The base is DeepSeek-generated whichever LM personalises it. That is the design, not a
#: confound: P0 is the base reused unchanged, so holding it fixed across generator arms is
#: what makes a P1 − P0 difference attributable to the personaliser rather than to whoever
#: wrote the pack underneath.
BASE_RUN = "c0c3-prism-objective"
BASE_CONDITION = "C3"
BASE_REPEAT = 1


def _configure(model: str) -> None:
    load_dotenv(override=False)
    set_model_override(model)
    set_sampling_override(cache=False, temperature=0.0)
    # The endpoint and the adapter come from the model's own record. Hardcoding DeepSeek's
    # pair here put gpt-oss on JSONAdapter with no schema to enforce it, and it invented a
    # block field on the tenth learner.
    dspy.configure(adapter=transport_for(model))


def _base_sections(lesson: str) -> list[ReviewPackSection]:
    run = json.loads((H1_RUNS / BASE_RUN / "run.json").read_text())
    case = next(
        c
        for c in run["cases"]
        if c["lesson"] == lesson
        and c["condition"] == BASE_CONDITION
        and c.get("repeat") == BASE_REPEAT
    )
    raw = case["sections_json"]
    sections = raw if isinstance(raw, list) else ast.literal_eval(raw)
    return [ReviewPackSection.model_validate(section) for section in sections]


def _plan(lesson: str) -> SessionPlanView:
    frozen = {c["lesson"]: c["plan"] for c in json.loads(EVAL_SET_PATH.read_text())["cases"]}
    runner_plan, _ = clean_plan({**frozen[lesson], "lesson_key": lesson})
    return SessionPlanView.model_validate(runner_plan)


#: Learners personalised at once. Every learner is an independent call over the same frozen
#: base, so the only reason this was ever serial is that nobody made it otherwise: 26 learners
#: took two hours at roughly five minutes each. DeepSeek allows 2,500 concurrent connections
#: per account on flash, and one learner is two or three section calls, so even the whole
#: cohort at once is under a hundred in flight. The default matches the H1 grid's gate rather
#: than the provider's ceiling, because the mantle gateway the gpt-oss arm uses publishes no
#: limit and this is shared credit.
DEFAULT_CONCURRENCY = 6


async def _one_learner(
    *,
    personaliser: object,
    lesson: str,
    plan: SessionPlanView,
    base: list[ReviewPackSection],
    base_dump: list[dict],
    sources: LessonSources,
    student: object,
    states: dict,
    policy: object,
    gate: asyncio.Semaphore,
) -> list[dict]:
    """This learner's P0 and P1 rows, in that order.

    P0 is the base reused unchanged, so it is a record of what was reused rather than
    anything generated; only P1 costs a call.
    """
    dumped_states = {key: value.model_dump(mode="json") for key, value in states.items()}
    async with gate:
        pack = await personaliser.personalise(
            session_plan=plan,
            base_sections=base,
            learner_states=states,
            base_pack_id=f"{BASE_RUN}/{lesson}/{BASE_CONDITION}/r{BASE_REPEAT}",
            focal_learner_id=student.id,
            policy=policy,
            sources=sources,
        )
    personalisation = [outcome.model_dump(mode="json") for outcome in pack.personalisation]
    print(f"  {lesson} {student.id}: P1 outcomes {[o['outcome'] for o in personalisation]}")
    return [
        {
            "lesson": lesson,
            "student": student.id,
            "condition": "P0",
            "learner_states": dumped_states,
            "sections": base_dump,
            "personalisation": None,
        },
        {
            "lesson": lesson,
            "student": student.id,
            "condition": "P1",
            "learner_states": dumped_states,
            "sections": [section.model_dump(mode="json") for section in pack.sections],
            "personalisation": personalisation,
        },
    ]


async def run(label: str, model: str, concurrency: int = DEFAULT_CONCURRENCY) -> Path:
    _configure(model)
    personaliser = build_review_pack_personaliser()
    policy = profile_for(Hypothesis.H2, ConditionCode.P1).generation_policy()
    gate = asyncio.Semaphore(concurrency)

    pending = []
    for lesson in LESSONS:
        classwork = load(lesson)
        plan = _plan(lesson)
        base = _base_sections(lesson)
        base_dump = [section.model_dump(mode="json") for section in base]
        sources = LessonSources.unresolved(plan.references)
        pending += [
            _one_learner(
                personaliser=personaliser,
                lesson=lesson,
                plan=plan,
                base=base,
                base_dump=base_dump,
                sources=sources,
                student=student,
                states=states_for(classwork, student),
                policy=policy,
                gate=gate,
            )
            for student in classwork.students
        ]

    # gather keeps its inputs' order, so the record is lesson-then-learner-then-condition
    # whatever order the calls actually finish in. Only the progress lines interleave.
    cases = [row for learner in await asyncio.gather(*pending) for row in learner]

    out = RUNS / label
    out.mkdir(parents=True, exist_ok=True)
    (out / "run.json").write_text(
        json.dumps(
            {
                "label": label,
                "model": model,
                "base": {"run": BASE_RUN, "condition": BASE_CONDITION, "repeat": BASE_REPEAT},
                "policy_condition": "P1",
                "cases": cases,
            },
            indent=1,
        )
        + "\n"
    )
    return out / "run.json"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--label", default="h2-deepseek-native")
    parser.add_argument("--model", default="openai/deepseek-v4-flash")
    parser.add_argument(
        "--concurrency",
        type=int,
        default=DEFAULT_CONCURRENCY,
        help=f"learners personalised at once (default {DEFAULT_CONCURRENCY})",
    )
    args = parser.parse_args()
    path = asyncio.run(run(args.label, args.model, args.concurrency))
    print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
