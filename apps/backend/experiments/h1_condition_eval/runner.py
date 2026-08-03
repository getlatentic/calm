"""Run C0-C3 over the frozen lesson set and record the result as a labelled run.

The H1 counterpart of ``p1_prompt_eval``, and the same standing rule: no change to
what a condition puts in front of the model ships on green tests alone. Freeze the
lessons, run every condition, record, compare against the previous label.

The label fingerprints everything that decides what the model sees — the signature's
instructions, each condition's ``instruction_summary``, and the source of the evidence
builder itself. Scoping evidence differently is a prompt change even though no prompt
string moved, so hashing the strings alone would let two materially different runs share
an id.

    uv run python -m experiments.h1_condition_eval.runner              # label from the code
    uv run python -m experiments.h1_condition_eval.runner --label pre  # name it yourself
    uv run python -m experiments.h1_condition_eval.runner --lessons t3-w02
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import inspect
import json
import re
from pathlib import Path
from typing import Any

import dspy

from app.domains.experiments.domain.types import ConditionCode
from app.domains.experiments.study_pack import request_builder as request_builder_module
from app.domains.experiments.study_pack.profiles import H1_CONDITION_PROFILES
from app.domains.experiments.study_pack.request_builder import (
    StudyPackConditionRequestBuilder,
)
from app.domains.experiments.study_pack.service import ConditionedStudyPackService
from app.infra.dspy_lm import build_dspy_lm
from app.shared.session_plan_view import SessionPlanView
from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.log import append_run

RUNS_DIR = Path(__file__).parent / "runs"
CONDITIONS = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)

# Any REF-like marker left in prose, under any dash. C0/C1 carry none, so one surviving
# marker in C2/C3 tells a rater which condition they are holding.
_INLINE_REF = re.compile(r"REF[-‐-―−\s]*\d+", re.IGNORECASE)
_RAW_LATEX = re.compile(r"(?<!\\)\\\[|\\begin\{(align|array)\}|\\times|\\text\{")


def fingerprint() -> str:
    """Hash of everything that decides what a condition puts in front of the model."""
    from app.domains.experiments.study_pack.generation import (
        GenerateStudyPackSectionSignature,
    )

    builder = StudyPackConditionRequestBuilder()
    material = [
        str(GenerateStudyPackSectionSignature.instructions),
        *(builder._instruction_summary(H1_CONDITION_PROFILES[code]) for code in CONDITIONS),
        inspect.getsource(request_builder_module._block_text),
        inspect.getsource(StudyPackConditionRequestBuilder._step_evidence),
    ]
    digest = hashlib.sha256("\n".join(material).encode()).hexdigest()[:10]
    return f"h1-{digest}"


def _pack_metrics(sections: list[Any]) -> dict[str, int]:
    blocks = [block for section in sections for block in section.blocks]
    text = "\n".join(block.text or "" for block in blocks)
    return {
        "sections": len(sections),
        "blocks": len(blocks),
        "chars": len(text),
        "blocks_with_source_refs": sum(1 for block in blocks if block.source_refs),
        "inline_ref_markers": len(_INLINE_REF.findall(text)),
        "raw_latex_markers": len(_RAW_LATEX.findall(text)),
    }


async def _run_case(
    service: ConditionedStudyPackService, lesson: str, plan_dict: dict[str, Any]
) -> list[dict[str, Any]]:
    plan = SessionPlanView.model_validate(plan_dict)
    builder = StudyPackConditionRequestBuilder()
    rows: list[dict[str, Any]] = []
    for code in CONDITIONS:
        profile = H1_CONDITION_PROFILES[code]
        units = builder._build_units(plan=plan, profile=profile, learner_states={})
        evidence = [item for unit in units for item in (unit.source_evidence or [])]
        result = await service.generate_base(
            experiment_id="h1-condition-eval",
            lesson_id=lesson,
            session_plan=plan,
            profile=profile,
        )
        rows.append(
            {
                "lesson": lesson,
                "condition": code.value,
                "units": len(units),
                "evidence_items": len(evidence),
                "evidence_chars": sum(len(item.excerpt) for item in evidence),
                **_pack_metrics(result.sections),
                "sections_json": [section.model_dump(mode="json") for section in result.sections],
            }
        )
        print(
            f"  {lesson:8s} {code.value}  "
            + "  ".join(
                f"{key}={rows[-1][key]}"
                for key in ("evidence_items", "evidence_chars", "chars", "inline_ref_markers")
            )
        )
    return rows


async def main_async(label: str | None, lessons: list[str] | None, notes: str) -> int:
    if not EVAL_SET_PATH.exists():
        raise SystemExit("no frozen eval set — run experiments.h1_condition_eval.dataset first")
    cases = json.loads(EVAL_SET_PATH.read_text())["cases"]
    if lessons:
        cases = [case for case in cases if case["lesson"] in lessons]
    label = label or fingerprint()
    print(f"run label: {label}   lessons: {[case['lesson'] for case in cases]}")

    dspy.configure(lm=build_dspy_lm())
    service = ConditionedStudyPackService()
    rows: list[dict[str, Any]] = []
    for case in cases:
        rows.extend(await _run_case(service, case["lesson"], case["plan"]))

    run_dir = RUNS_DIR / label
    run_dir.mkdir(parents=True, exist_ok=True)
    (run_dir / "run.json").write_text(
        json.dumps({"label": label, "cases": rows}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    log_path = append_run(
        label, [{k: v for k, v in row.items() if k != "sections_json"} for row in rows], notes=notes
    )
    print(f"\nwrote {run_dir}/run.json and appended {len(rows)} rows to {log_path.name}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--label", help="name this run instead of fingerprinting the code")
    parser.add_argument("--lessons", nargs="*", help="restrict to these lesson keys")
    parser.add_argument("--notes", default="", help="what this run is testing")
    args = parser.parse_args()
    return asyncio.run(main_async(args.label, args.lessons, args.notes))


if __name__ == "__main__":
    raise SystemExit(main())
