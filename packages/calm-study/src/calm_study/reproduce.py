"""Run a reported study run again from its own record, refusing when today's code differs.

A reported run's folder says how it was generated: the arm, the lessons, the conditions, the
draws. The pipeline version is the one fact it predates, so it is named here.

H1 also recorded a digest of every prompt input. The reproduction recomputes those digests
under today's code and the run's own settings, and refuses to start while any one differs.
H2 recorded none. Its prompts are held by the frozen ``2026-09-02`` pipeline, which
``apps/backend/tests/test_review_pack_pipelines.py`` checks byte for byte.
"""

from __future__ import annotations

import json
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from calm.revision_note.domain.pipeline import ReviewPackPipeline

from calm_study.cli import option_flags
from calm_study.paths import harness_dir


@dataclass(frozen=True)
class ReportedRun:
    """A run the study reports: which hypothesis it answers, and the code that generated it."""

    hypothesis: str
    pipeline: ReviewPackPipeline


REPORTED_RUNS: dict[str, ReportedRun] = {
    "c0c3-prism-objective": ReportedRun("h1", ReviewPackPipeline.V2026_08_25),
    "h2-deepseek-clean": ReportedRun("h2", ReviewPackPipeline.V2026_09_02),
}

#: What a reproduction may still choose: where it is written, and a subset of what it reruns.
SELECTION_OPTIONS = {
    "h1": {"--label", "--resume", "--lessons", "--conditions", "--repeats"},
    "h2": {"--label", "--resume", "--lessons", "--concurrency"},
}


def reproduction_argv(hypothesis: str, label: str, options: Sequence[str]) -> list[str]:
    """The runner's arguments that regenerate ``label``, then the caller's selection options.

    The selection options come last, so ``--lessons t3-w05`` narrows the rerun. Any option
    that would change what the model is sent is refused.
    """
    reported = REPORTED_RUNS.get(label)
    if reported is None:
        raise ValueError(f"{label} is not a reported run; reported: {', '.join(REPORTED_RUNS)}")
    if reported.hypothesis != hypothesis:
        raise ValueError(f"{label} is a {reported.hypothesis} run, not {hypothesis}")
    changed = option_flags(options) - SELECTION_OPTIONS[hypothesis]
    if changed:
        raise ValueError(
            f"{', '.join(sorted(changed))} would change what {label} sent; a reproduction "
            f"takes only {', '.join(sorted(SELECTION_OPTIONS[hypothesis]))}"
        )
    record = _run_record(hypothesis, label)
    argv = _h1_argv(record, reported) if hypothesis == "h1" else _h2_argv(record, reported)
    if hypothesis == "h1":
        _refuse_changed_inputs(label, record, reported)
    named = option_flags(options) & {"--label", "--resume"}
    label_options = [] if named else ["--label", f"{label}-repro"]
    return argv + label_options + list(options)


def _run_folder(hypothesis: str, label: str) -> Path:
    harness = "h1_condition_eval" if hypothesis == "h1" else "h2_personalisation_eval"
    return harness_dir(harness) / "runs" / label


def _run_record(hypothesis: str, label: str) -> dict[str, Any]:
    path = _run_folder(hypothesis, label) / "run.json"
    if not path.exists():
        raise ValueError(
            f"{path} is missing; fetch the study's inputs with "
            "scripts/seeds/fetch_datasets.py --experiments, or pass --root"
        )
    record: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return record


def _h1_argv(record: dict[str, Any], reported: ReportedRun) -> list[str]:
    arm = record["arm"]
    cases = record["cases"]
    return [
        "--model", arm["model"],
        "--generator", arm["generator"],
        "--repair", arm["repair"],
        "--signatures", arm["signatures"],
        "--note-source", arm["note_source"],
        "--figures", arm["figures"],
        "--context-variant", arm["context_variant"],
        "--pipeline", reported.pipeline.value,
        "--repeats", str(max(case["repeat"] for case in cases)),
        "--lessons", *_in_order(case["lesson"] for case in cases),
        "--conditions", *sorted(_in_order(case["condition"] for case in cases)),
    ]  # fmt: skip


def _h2_argv(record: dict[str, Any], reported: ReportedRun) -> list[str]:
    from calm_study.h2_personalisation_eval.runner import BasePacks

    base = record["base"]
    default = BasePacks(run=base["run"])
    if (base["condition"], base["repeat"]) != (default.condition, default.repeat):
        raise ValueError(
            f"{record['label']} personalised {base['condition']} draw {base['repeat']}; "
            f"the runner personalises {default.condition} draw {default.repeat}"
        )
    return [
        "--model", record["model"],
        "--base-run", base["run"],
        "--pipeline", reported.pipeline.value,
        "--lessons", *_in_order(case["lesson"] for case in record["cases"]),
    ]  # fmt: skip


def _refuse_changed_inputs(label: str, record: dict[str, Any], reported: ReportedRun) -> None:
    """Refuse while any prompt input the run fingerprinted differs under today's code."""
    # Imported here: it loads DSPy, which choosing an H2 reproduction does not need.
    from calm_dspy.models.lm import set_sampling_override

    from calm_study.h1_condition_eval.fingerprints import material_digests

    fingerprint = _run_folder("h1", label) / "fingerprint.json"
    recorded: dict[str, str] = json.loads(fingerprint.read_text(encoding="utf-8"))["inputs"]
    arm = record["arm"]
    # The runner sets the same before it records its own fingerprint.
    set_sampling_override(cache=False, temperature=0.0)
    today = material_digests(
        arm["model"],
        arm["generator"],
        arm["repair"],
        arm["signatures"],
        arm["note_source"],
        arm["figures"],
        context_variant=arm["context_variant"],
        pipeline=reported.pipeline,
    )
    differing = sorted(name for name in recorded if today.get(name) != recorded[name])
    if differing:
        raise ValueError(f"today's code sends {label} different inputs: {', '.join(differing)}")
    print(
        f"{label}: all {len(recorded)} fingerprinted inputs match "
        f"on pipeline {reported.pipeline.value}"
    )


def _in_order(values: Iterable[str]) -> list[str]:
    return list(dict.fromkeys(values))
