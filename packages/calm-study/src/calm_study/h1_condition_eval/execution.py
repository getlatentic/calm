"""Execute an H1 evaluation grid and persist its reproducibility record."""

import asyncio
import functools
import json
from pathlib import Path
from typing import Any

import dspy
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note import tracing
from calm.revision_note.generate_base import (
    GenerateBaseReviewPack,
)
from calm.revision_note.request.base.builder import (
    BaseReviewPackRequestBuilder,
)
from calm.revision_note.request.evidence import (
    FigureSource,
)
from calm.revision_note.request.sources import (
    LessonSources,
)
from calm.revision_note.revision.finalise_pack import (
    FinaliseReviewPack,
)
from calm_dspy.models.lm import (
    build_dspy_lm,
    set_model_override,
    set_responses_api,
    set_sampling_override,
    transport_for,
)
from calm_dspy.revision_note.critique_sections import (  # noqa: E501
    CritiqueSections,
)
from calm_dspy.revision_note.edit_section import (
    EditSection,
)
from calm_dspy.revision_note.repair_section import (
    RepairGeneratedSection,
)
from dotenv import load_dotenv
from dspy.utils.exceptions import AdapterParseError

from calm_study.design.conditions.policies import ConditionProfile
from calm_study.design.conditions.variants import profiles_for_variant
from calm_study.design.types import ConditionCode
from calm_study.h1_condition_eval.cell_store import read_cell, write_cell
from calm_study.h1_condition_eval.config import H1_EVAL_CONDITIONS, RunConfig
from calm_study.h1_condition_eval.fingerprints import fingerprint, write_fingerprint
from calm_study.h1_condition_eval.generator_arms import GENERATOR_ARMS, harness_for
from calm_study.h1_condition_eval.log import append_run
from calm_study.h1_condition_eval.loop_observer import LoopObserver
from calm_study.h1_condition_eval.measurements import (
    eaten_latex_commands,
    evidence_record,
    pack_metrics,
    validation_metrics,
)
from calm_study.h1_condition_eval.metrics import notes_by_lesson, score
from calm_study.h1_condition_eval.note_editorial import clean_plan, describe_note_source
from calm_study.paths import eval_set_path, h1_runs_dir
from calm_study.run_folders import open_run


@functools.lru_cache(maxsize=1)
def _teacher_notes(eval_set: Path) -> dict[str, str]:
    """Each lesson's teacher notes, read once while the eval set stays the same."""
    return notes_by_lesson(eval_set) if eval_set.exists() else {}


async def run_case(
    generator: GenerateBaseReviewPack,
    lesson: str,
    plan_dict: dict[str, Any],
    condition: ConditionCode,
    profile: ConditionProfile,
    arm: dict[str, object],
    *,
    figures: FigureSource,
) -> list[dict[str, Any]]:
    """Generate and measure one lesson-condition cell."""
    plan = SessionPlanView.model_validate(plan_dict)
    sources = LessonSources.unresolved(plan.references)
    units = (
        BaseReviewPackRequestBuilder(figures=figures)
        .build(
            session_plan=plan,
            policy=profile.generation_policy(),
            sources=sources,
        )
        .units
    )
    evidence = [item for unit in units for item in (unit.source_evidence or [])]
    try:
        result = await generator.generate(
            session_plan=plan,
            policy=profile.generation_policy(),
            sources=sources,
        )
    except AdapterParseError as error:
        print(f"  {lesson:8} {condition.value}  DREW A DUD: {type(error).__name__}: {error!s:.90}")
        return []

    row = {
        "lesson": lesson,
        "condition": condition.value,
        **arm,
        "units": len(units),
        "evidence_items": len(evidence),
        "evidence_chars": sum(len(item.excerpt) for item in evidence),
        "evidence_record": evidence_record(units),
        **pack_metrics(result.sections),
        **validation_metrics(result),
        **score(
            _teacher_notes(eval_set_path()).get(lesson, ""),
            [section.model_dump(mode="json") for section in result.sections],
        ),
        "sections_json": [section.model_dump(mode="json") for section in result.sections],
    }
    print(
        f"  {lesson:8s} {condition.value}  "
        + "  ".join(
            f"{key}={row[key]}"
            for key in (
                "evidence_items",
                "evidence_chars",
                "chars",
                "inline_ref_markers",
                "findings",
                "repaired",
            )
        )
    )
    for finding in row["findings_text"]:
        print(f"           · {finding}")
    return [row]


def _selected_cases(config: RunConfig) -> list[dict[str, Any]]:
    if not eval_set_path().exists():
        raise SystemExit("no frozen eval set — run calm_study.h1_condition_eval.dataset first")
    cases: list[dict[str, Any]] = json.loads(eval_set_path().read_text(encoding="utf-8"))["cases"]
    if config.lessons:
        cases = [case for case in cases if case["lesson"] in config.lessons]
    if config.note_source != "clean":
        return cases

    cleaned = []
    for case in cases:
        plan = dict(case["plan"])
        plan["lesson_key"] = case["lesson"]
        plan, edits = clean_plan(plan)
        for edit in edits:
            print(f"  {case['lesson']}/{edit}")
        cleaned.append({**case, "plan": plan})
    return cleaned


def _selected_conditions(config: RunConfig) -> tuple[ConditionCode, ...]:
    return tuple(
        code
        for code in H1_EVAL_CONDITIONS
        if not config.conditions or code.value in config.conditions
    )


def _configure_model(config: RunConfig) -> None:
    load_dotenv(override=False)
    set_model_override(config.model)
    set_sampling_override(cache=False, temperature=config.temperature)
    # Only the dspy arms. The framework harnesses call chat completions and refuse
    # anything else, so asking for `/responses` on their behalf would exclude them from
    # their own run. Where it IS taken, JSONAdapter comes with it: `/responses` is only
    # worth going to for the enforced schema and the native `function_call`, and
    # ChatAdapter would go on writing `[[ ## tool_calls ## ]]` into prose regardless of
    # which endpoint carried it.
    on_dspy = harness_for(config.generator).recorded().get("framework") == "dspy"
    if on_dspy:
        dspy.configure(adapter=transport_for(config.model or ""))
    else:
        set_responses_api(False)


async def run_evaluation(config: RunConfig) -> int:
    """Execute the configured lesson-condition grid and persist its records."""
    cases = _selected_cases(config)
    conditions = _selected_conditions(config)
    _configure_model(config)
    stem = config.label or fingerprint(
        config.model,
        config.generator,
        config.repair,
        config.signatures,
        config.note_source,
        config.figures,
        context_variant=config.context_variant,
        pipeline=config.pipeline,
    )
    label, run_dir = open_run(h1_runs_dir(), stem=stem, resume=config.resume)
    arm_record: dict[str, object] = {
        "model": config.model or "config-default",
        "generator": config.generator,
        # The harness is an arm dimension beside the condition, not a name. Resolved here
        # so a run refuses to start rather than recording an arm nobody can reconstruct.
        "harness": harness_for(config.generator).recorded(),
        "repair": config.repair,
        "signatures": config.signatures,
        "note_source": config.note_source,
        "figures": config.figures,
        # Which definition of the lesson-plan conditions this run executed. `v3` is the
        # frozen one; anything else is a named diagnostic derived from it (variants.py),
        # and a run that does not say which it ran cannot be compared to one that does.
        "context_variant": config.context_variant,
        # The generation code version: the composer's tools, the critic, the repair schema.
        "pipeline": config.pipeline.value,
    }
    profiles = profiles_for_variant(config.context_variant)
    harness = harness_for(config.generator).recorded()
    print(
        f"run label: {label}   arm: {arm_record['generator']}/{arm_record['model']}   "
        f"harness: {harness['loop']} on {harness['framework']} "
        f"{harness['framework_version']}   "
        f"conditions: {[condition.value for condition in conditions]}   "
        f"context: {config.context_variant}   "
        f"lessons: {[case['lesson'] for case in cases]}"
    )
    print(f"  NOTES: {describe_note_source(config.note_source)}")
    arm = GENERATOR_ARMS[config.generator]
    unsupported = [code.value for code in conditions if not arm.supports(profiles[code])]
    if unsupported:
        raise SystemExit(
            f"--generator {config.generator} reads evidence through tools, and "
            f"{unsupported} have none. Use --generator compose for those conditions."
        )

    observer = LoopObserver()
    observer.watch_the_loop()
    dspy.configure(callbacks=[*(getattr(dspy.settings, "callbacks", None) or []), observer])
    dspy.configure(lm=build_dspy_lm())
    tracing.start_capture(stream_to=run_dir / "traces.jsonl")
    gate = asyncio.Semaphore(6)
    lm = build_dspy_lm()

    def generator_for(case: dict[str, Any], code: ConditionCode) -> GenerateBaseReviewPack:
        section_generator = arm.build(
            profile=profiles[code],
            case=case,
            workspace_root=h1_runs_dir() / label / "workspace" / code.value / case["lesson"],
            signatures=config.signatures,
            pipeline=config.pipeline,
        )
        return GenerateBaseReviewPack(
            request_builder=BaseReviewPackRequestBuilder(figures=config.figures),
            generator=section_generator,
            finalise=FinaliseReviewPack(
                generator=section_generator,
                repairer=RepairGeneratedSection(lm=lm, pipeline=config.pipeline),
                critic=CritiqueSections(lm=lm, pipeline=config.pipeline),
                reviser=EditSection(lm=lm) if config.repair == "edit" else None,
            ),
        )

    async def run_cell(
        case: dict[str, Any], code: ConditionCode, repeat: int
    ) -> list[dict[str, Any]]:
        cell = cells_dir / f"{case['lesson']}.{code.value}.r{repeat}.json"
        if (done := read_cell(cell, arm_record)) is not None:
            print(f"  {case['lesson']:8s} {code.value}  already done")
            return done
        async with gate:
            try:
                rows = await run_case(
                    generator_for(case, code),
                    case["lesson"],
                    case["plan"],
                    code,
                    profiles[code],
                    arm_record,
                    figures=config.figures,
                )
            except Exception as error:  # noqa: BLE001 - one controlled stochastic redraw
                print(f"  {case['lesson']:8s} {code.value}  re-drawing after {error!r}")
                rows = await run_case(
                    generator_for(case, code),
                    case["lesson"],
                    case["plan"],
                    code,
                    profiles[code],
                    arm_record,
                    figures=config.figures,
                )
        for row in rows:
            row["repeat"] = repeat
        write_cell(cell, arm_record, rows)
        return rows

    cells_dir = run_dir / "cells"
    cell_rows = []
    for repeat in range(1, config.repeats + 1):
        if config.repeats > 1:
            print(f"  --- repeat {repeat}/{config.repeats}")
        cell_rows += await asyncio.gather(
            *(run_cell(case, code, repeat) for case in cases for code in conditions)
        )

    order = {code.value: index for index, code in enumerate(conditions)}
    rows = sorted(
        (row for cell in cell_rows for row in cell),
        key=lambda row: (row.get("repeat", 1), row["lesson"], order[row["condition"]]),
    )
    _report_run_warnings(observer, rows)
    write_fingerprint(
        run_dir,
        label,
        note=config.notes,
        model=config.model,
        generator=config.generator,
        repair=config.repair,
        signatures=config.signatures,
        note_source=config.note_source,
        figures=config.figures,
        context_variant=config.context_variant,
        pipeline=config.pipeline,
    )
    _write_traces(run_dir)
    _write_run(run_dir, label, rows, arm_record)
    log_path = append_run(
        label,
        [
            {
                key: value
                for key, value in row.items()
                if key not in ("sections_json", "evidence_record")
            }
            for row in rows
        ],
        notes=config.notes,
    )
    print(f"\nwrote {run_dir}/run.json and appended {len(rows)} rows to {log_path.name}")
    return 0


def _report_run_warnings(observer: LoopObserver, rows: list[dict[str, Any]]) -> None:
    print(f"  loops: {observer.summary()}")
    if detail := observer.detail():
        print("  " + detail.replace("\n", "\n  "))
    if observer.abandoned_loops:
        print(
            f"  WARNING {observer.abandoned_loops} loop(s) gave up without submitting. "
            "Those sections are short, not failed."
        )
    eaten = eaten_latex_commands(rows)
    if eaten:
        print(
            f"  WARNING {len(eaten)} block(s) carry a control character where a LaTeX "
            f"command should be: {sorted(set(eaten))}."
        )


def _write_traces(run_dir: Path) -> None:
    """Close the capture window. The file was written as the loops ran."""
    traces = tracing.drain()
    if traces:
        print(f"captured {len(traces)} agent traces -> {(run_dir / 'traces.jsonl').name}")


def _write_run(
    run_dir: Path, label: str, rows: list[dict[str, Any]], arm: dict[str, object]
) -> None:
    """The run, with the arm written out in words.

    ``fingerprint.json`` records the same settings as SHA-256 digests, which is what a
    fingerprint is for and is unreadable by design. For nine days both judged runs
    carried ``note_source`` = sha256("raw") there and nothing said so anywhere a person
    would look, so the study's headline number was measured on the uncorrected
    transcription without anyone noticing. A run now states what it read.
    """
    plans_used = {
        case["lesson"]: case["plan_sha256"]
        for case in json.loads(eval_set_path().read_text(encoding="utf-8"))["cases"]
    }
    (run_dir / "run.json").write_text(
        json.dumps(
            {"label": label, "arm": arm, "plans": plans_used, "cases": rows},
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
