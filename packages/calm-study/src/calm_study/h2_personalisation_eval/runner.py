"""Run P0 and P1 for every transcribed learner, over the judged base packs.

P0 is the base pack unchanged — the C3 artefact from the clean-harness ladder run,
reused rather than regenerated, so the H2 base is a condition-run artefact with its
own judgments behind it. P1 personalises that same pack for one learner through the
production pipeline (`learner_note_personaliser`), with the learner's state
derived from their marked script and nothing else.

The run directory is written under this package, and git ignores it. A run.json carries
pseudonymous student-NN ids and derived learner state; check a new run against the five
checks in ``apps/backend/.gitignore`` before keeping it in the working records.

Each run has a folder of its own, `<label>-<UTC start>`. Each learner is saved as it
finishes, under `<run>/learners/`, and `--resume <run>` picks up where it stopped.
Nothing used to reach disk until all 26 were done, so a run interrupted at 11 learners
lost all eleven — an hour of calls that were already paid for.

    uv run python -m calm_study.h2_personalisation_eval.runner --label h2-deepseek
    uv run python -m calm_study.h2_personalisation_eval.runner --resume h2-20260925T183005Z
"""

from __future__ import annotations

import argparse
import ast
import asyncio
import json
from collections.abc import Sequence
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

import dspy
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note.domain.generation_policy import ReviewPackGenerationPolicy
from calm.revision_note.domain.pipeline import CURRENT_PIPELINE, ReviewPackPipeline
from calm.revision_note.domain.section.schemas import (
    ReviewPackSection,
)
from calm.revision_note.personalise import PersonaliseReviewPack
from calm.revision_note.request.schemas import ObjectiveLearnerState
from calm.revision_note.request.sources import (
    LessonSources,
)
from calm_dspy.models.lm import (
    build_dspy_lm,
    set_model_override,
    set_sampling_override,
    transport_for,
)
from calm_dspy.revision_note.programs import learner_note_personaliser, section_collaborators
from dotenv import load_dotenv

from calm_study.design.conditions.profiles import profile_for
from calm_study.design.types import ConditionCode, Hypothesis
from calm_study.h1_condition_eval.note_editorial import clean_plan
from calm_study.h2_personalisation_eval.learner_states import states_for
from calm_study.h2_personalisation_eval.students import LESSONS, StudentScript, load
from calm_study.paths import eval_set_path, h1_runs_dir, h2_runs_dir
from calm_study.pipeline_argument import add_pipeline_argument
from calm_study.run_folders import add_run_arguments, open_run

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


@dataclass(frozen=True)
class BasePacks:
    """The H1 run, condition and repeat whose packs P1 personalises and P0 reuses."""

    run: str = BASE_RUN
    condition: str = BASE_CONDITION
    repeat: int = BASE_REPEAT

    def pack_id(self, lesson: str) -> str:
        return f"{self.run}/{lesson}/{self.condition}/r{self.repeat}"


@dataclass(frozen=True)
class Arm:
    """What decides a P1 answer besides the learner: the model, the base packs, the code."""

    model: str
    base: BasePacks = field(default_factory=BasePacks)
    pipeline: ReviewPackPipeline = CURRENT_PIPELINE

    def identity(self) -> dict[str, object]:
        """The arm as a run and each checkpoint record it."""
        return {"model": self.model, "base": asdict(self.base), "pipeline": self.pipeline.value}


def _configure(model: str) -> None:
    load_dotenv(override=False)
    set_model_override(model)
    set_sampling_override(cache=False, temperature=0.0)
    # The endpoint and the adapter come from the model's own record. Hardcoding DeepSeek's
    # pair here put gpt-oss on JSONAdapter with no schema to enforce it, and it invented a
    # block field on the tenth learner.
    dspy.configure(adapter=transport_for(model))


def _base_sections(base: BasePacks, lesson: str) -> list[ReviewPackSection]:
    run = json.loads((h1_runs_dir() / base.run / "run.json").read_text(encoding="utf-8"))
    case = next(
        c
        for c in run["cases"]
        if c["lesson"] == lesson
        and c["condition"] == base.condition
        and c.get("repeat") == base.repeat
    )
    raw = case["sections_json"]
    sections = raw if isinstance(raw, list) else ast.literal_eval(raw)
    return [ReviewPackSection.model_validate(section) for section in sections]


def _plan(lesson: str) -> SessionPlanView:
    frozen = {
        c["lesson"]: c["plan"]
        for c in json.loads(eval_set_path().read_text(encoding="utf-8"))["cases"]
    }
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


def _checkpoint(label: str, lesson: str, student_id: str) -> Path:
    return h2_runs_dir() / label / "learners" / f"{lesson}.{student_id}.json"


def _save(path: Path, arm: Arm, rows: list[dict[str, Any]]) -> None:
    """Write one learner's rows the moment they exist, atomically.

    Through a temporary file and a rename, so a run killed mid-write leaves either the
    previous file or the new one, never half of either.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    scratch = path.with_suffix(".partial")
    scratch.write_text(
        json.dumps({**arm.identity(), "rows": rows}, indent=1) + "\n", encoding="utf-8"
    )
    scratch.replace(path)


def _resume(path: Path, arm: Arm) -> list[dict[str, Any]] | None:
    """A finished learner's rows, or None if this run has to generate them.

    A checkpoint from a different model, base pack or pipeline is a different
    experiment's answer to the same question. Refused rather than reused: silently
    mixing two arms into one run is the failure this guards against, and it would be
    invisible in the result.
    """
    if not path.exists():
        return None
    saved = json.loads(path.read_text(encoding="utf-8"))
    identity = arm.identity()
    if {key: saved.get(key) for key in identity} != identity:
        raise SystemExit(
            f"{path.name} was generated by a different arm ({saved.get('model')}, "
            f"base {saved.get('base')}, pipeline {saved.get('pipeline')}). Delete "
            f"{path.parent} to regenerate, or run under a new --label."
        )
    rows: list[dict[str, Any]] = saved["rows"]
    return rows


async def _one_learner(
    *,
    personaliser: PersonaliseReviewPack,
    lesson: str,
    plan: SessionPlanView,
    arm: Arm,
    base_sections: list[ReviewPackSection],
    base_dump: list[dict[str, Any]],
    sources: LessonSources,
    student: StudentScript,
    states: dict[str, ObjectiveLearnerState],
    policy: ReviewPackGenerationPolicy,
    gate: asyncio.Semaphore,
    label: str,
) -> list[dict[str, Any]]:
    """This learner's P0 and P1 rows, in that order, saved before they are returned.

    P0 is the base reused unchanged, so it is a record of what was reused rather than
    anything generated; only P1 costs a call — and that call is what the checkpoint
    protects. A learner already on disk is returned without calling anything.
    """
    path = _checkpoint(label, lesson, student.id)
    if (done := _resume(path, arm)) is not None:
        print(f"  {lesson} {student.id}: already done")
        return done

    dumped_states = {key: value.model_dump(mode="json") for key, value in states.items()}
    async with gate:
        pack = await personaliser.personalise(
            session_plan=plan,
            base_sections=base_sections,
            learner_states=states,
            base_pack_id=arm.base.pack_id(lesson),
            focal_learner_id=student.id,
            policy=policy,
            sources=sources,
        )
    personalisation = [outcome.model_dump(mode="json") for outcome in pack.personalisation]
    rows: list[dict[str, Any]] = [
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
    _save(path, arm, rows)
    print(f"  {lesson} {student.id}: P1 outcomes {[o['outcome'] for o in personalisation]}")
    return rows


async def run(
    label: str,
    arm: Arm,
    *,
    lessons: tuple[str, ...] = LESSONS,
    concurrency: int = DEFAULT_CONCURRENCY,
) -> Path:
    _configure(arm.model)
    personaliser = learner_note_personaliser(section_collaborators(build_dspy_lm(), arm.pipeline))
    policy = profile_for(Hypothesis.H2, ConditionCode.P1).generation_policy()
    gate = asyncio.Semaphore(concurrency)

    pending = []
    for lesson in lessons:
        classwork = load(lesson)
        plan = _plan(lesson)
        base_sections = _base_sections(arm.base, lesson)
        base_dump = [section.model_dump(mode="json") for section in base_sections]
        sources = LessonSources.unresolved(plan.references)
        pending += [
            _one_learner(
                personaliser=personaliser,
                lesson=lesson,
                plan=plan,
                arm=arm,
                base_sections=base_sections,
                base_dump=base_dump,
                sources=sources,
                student=student,
                states=states_for(classwork, student),
                policy=policy,
                gate=gate,
                label=label,
            )
            for student in classwork.students
        ]

    # gather keeps its inputs' order, so the record is lesson-then-learner-then-condition
    # whatever order the calls actually finish in. Only the progress lines interleave.
    cases = [row for learner in await asyncio.gather(*pending) for row in learner]

    out = h2_runs_dir() / label
    out.mkdir(parents=True, exist_ok=True)
    (out / "run.json").write_text(
        json.dumps(
            {
                "label": label,
                **arm.identity(),
                "policy_condition": "P1",
                "cases": cases,
            },
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    return out / "run.json"


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    add_run_arguments(parser, stem_help="what this run is called (default h2)")
    add_pipeline_argument(parser)
    parser.add_argument("--model", default="openai/deepseek-v4-flash")
    parser.add_argument(
        "--lessons", nargs="*", default=list(LESSONS), help="restrict to these lesson keys"
    )
    parser.add_argument(
        "--base-run",
        default=BASE_RUN,
        help=f"the H1 run whose {BASE_CONDITION} packs are personalised (default {BASE_RUN})",
    )
    parser.add_argument(
        "--concurrency",
        type=int,
        default=DEFAULT_CONCURRENCY,
        help=f"learners personalised at once (default {DEFAULT_CONCURRENCY})",
    )
    args = parser.parse_args(argv)
    label, _folder = open_run(h2_runs_dir(), stem=args.label or "h2", resume=args.resume)
    arm = Arm(
        model=args.model,
        base=BasePacks(run=args.base_run),
        pipeline=ReviewPackPipeline(args.pipeline),
    )
    path = asyncio.run(run(label, arm, lessons=tuple(args.lessons), concurrency=args.concurrency))
    print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
