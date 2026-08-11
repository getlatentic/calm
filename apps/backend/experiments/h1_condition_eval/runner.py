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
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import dspy
from dotenv import load_dotenv
from dspy.utils.exceptions import AdapterParseError

from app.config import CONFIG
from app.domains.experiments.domain.types import ConditionCode
from app.domains.experiments.study_pack import request_builder as request_builder_module
from app.domains.experiments.study_pack import tracing
from app.domains.experiments.study_pack.agentic_generation import (
    AgenticStudyPackSectionGenerator,
    GenerateSectionByReadingSignature,
    evidence_toolset,
    file_tools,
    materialize_workspace,
    reading_tools,
    workspace_toolset,
)
from app.domains.experiments.study_pack.composition_workspace import (
    COMPOSE_TASK,
    ComposingStudyPackSectionGenerator,
    SectionDraft,
    composition_tools,
)
from app.domains.experiments.study_pack.critic import (
    CritiqueStudyPackSectionSignature,
    StudyPackCritic,
    learner_view,
)
from app.domains.experiments.study_pack.generation import (
    ExperimentStudyPackPersonaliser,
    GenerateStudyPackSectionSignature,
    RepairStudyPackSectionSignature,
    StudyPackSectionGenerator,
    prompt_unit,
)
from app.domains.experiments.study_pack.level_signatures import (
    GroundedSectionSignature,
    ReadGroundedSectionSignature,
    SectionSignature,
)
from app.domains.experiments.study_pack.profiles import (
    H1_CONDITION_PROFILES,
    ConditionProfile,
)
from app.domains.experiments.study_pack.request_builder import (
    StudyPackConditionRequestBuilder,
    revision_pack_spec,
)
from app.domains.experiments.study_pack.requests import StudyPackGenerationUnit
from app.domains.experiments.study_pack.revision_workspace import (
    FileEditingReviser,
    ReviseSectionByEditingSignature,
    editing_tools,
)
from app.domains.experiments.study_pack.service import (
    ConditionedGenerationResult,
    ConditionedStudyPackService,
)
from app.domains.experiments.study_pack.tracing import COMPLETED
from app.infra.dspy_lm import (
    build_dspy_lm,
    provider_routing,
    sampling_settings,
    set_model_override,
    set_provider_routing,
    set_sampling_override,
)
from app.infra.openrouter_routing import pin_to
from app.shared.llm_markup import count_bare_math
from app.shared.session_plan_view import SessionPlanView
from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.log import append_run
from experiments.h1_condition_eval.loop_observer import LoopObserver
from experiments.h1_condition_eval.metrics import notes_by_lesson, score
from experiments.h1_condition_eval.note_editorial import CLEAN_DIR, clean_plan

RUNS_DIR = Path(__file__).parent / "runs"
_NOTES = notes_by_lesson(EVAL_SET_PATH) if EVAL_SET_PATH.exists() else {}
CONDITIONS = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)

# Any REF-like marker left in prose, under any dash. C0/C1 carry none, so one surviving
# marker in C2/C3 tells a rater which condition they are holding.
_INLINE_REF = re.compile(r"REF[-‐-―−\s]*\d+", re.IGNORECASE)

# Enough of a unit to build a tool closure for fingerprinting; never generated from.
_SPECIMEN_UNIT = StudyPackGenerationUnit(
    unit_id="specimen", lesson_objective_id="specimen", objective_text="specimen"
)


def _tool_material(tools: list) -> str:
    """A tool roster as the model is shown it."""
    return "\n".join(f"{tool.__name__}: {inspect.getdoc(tool)}" for tool in tools)


def _noted_steps(profile: ConditionProfile, case: dict[str, Any]) -> list[dict[str, Any]]:
    """The steps this condition may read. Without retrieval it may read none."""
    if not profile.retrieval.enabled:
        return []
    return [step for step in case["plan"]["steps"] if step.get("note")]


def _notes_per_step(profile: ConditionProfile, case: dict[str, Any]) -> dict[str, str]:
    return {step["step_id"]: step["note"] for step in _noted_steps(profile, case)}


def _notes_per_lesson(profile: ConditionProfile, case: dict[str, Any]) -> dict[str, str]:
    steps = _noted_steps(profile, case)
    if not steps:
        return {}
    body = "\n\n".join(f"## {step['title']}\n\n{step['note']}" for step in steps)
    return {case["lesson"]: body}


@dataclass(frozen=True)
class GeneratorArm:
    """One ``--generator`` arm. ``notes`` is what it materialises on disk, if anything."""

    describe: str
    make: Callable[..., Any]
    notes: Callable[[ConditionProfile, dict[str, Any]], dict[str, str]] | None = None
    # Reading tools are the evidence channel: an arm built on them has nothing
    # to offer a condition that has no evidence, and its signature would order
    # the model to read sources that cannot exist.
    reads_evidence: bool = False

    def supports(self, profile: ConditionProfile) -> bool:
        return profile.retrieval.enabled or not self.reads_evidence

    def build(
        self,
        *,
        profile: ConditionProfile,
        case: dict[str, Any],
        workspace_root: Path,
        signatures: str,
    ) -> Any:  # noqa: ANN401
        root = (
            materialize_workspace(self.notes(profile, case), workspace_root) if self.notes else None
        )
        return self.make(root=root, signatures=signatures)


def _packed(*, root: Path | None, signatures: str) -> StudyPackSectionGenerator:
    return StudyPackSectionGenerator(lm=build_dspy_lm(), signature_mode=signatures)


def _composing(*, root: Path | None, signatures: str) -> ComposingStudyPackSectionGenerator:
    return ComposingStudyPackSectionGenerator(lm=build_dspy_lm(), signature_mode=signatures)


def _composing_v2(*, root: Path | None, signatures: str) -> ComposingStudyPackSectionGenerator:
    return ComposingStudyPackSectionGenerator(
        lm=build_dspy_lm(), signature_mode=signatures, loop=dspy.ReActV2
    )


def _composing_reader(*, root: Path | None, signatures: str) -> ComposingStudyPackSectionGenerator:
    return ComposingStudyPackSectionGenerator(
        lm=build_dspy_lm(), signature_mode=signatures, reader=evidence_toolset()
    )


def _reader(loop: type[dspy.Module], label: str) -> Callable[..., Any]:
    def make(*, root: Path | None, signatures: str) -> AgenticStudyPackSectionGenerator:
        return AgenticStudyPackSectionGenerator(
            lm=build_dspy_lm(), toolset=evidence_toolset(), loop=loop, label=label
        )

    return make


def _workspace_reader(label: str) -> Callable[..., Any]:
    def make(*, root: Path | None, signatures: str) -> AgenticStudyPackSectionGenerator:
        if root is None:
            raise ValueError(f"{label} needs a materialized workspace")
        return AgenticStudyPackSectionGenerator(
            lm=build_dspy_lm(), toolset=workspace_toolset(root), label=label
        )

    return make


GENERATOR_ARMS: dict[str, GeneratorArm] = {
    "packed": GeneratorArm("note serialized in, section returned in one shot", _packed),
    "compose": GeneratorArm("the section is WRITTEN block-by-block through tools", _composing),
    "compose-v2": GeneratorArm(
        "compose over NATIVE tool calling: same tools, the turn is a tool_calls field "
        "rather than text to parse back. 0/6 duds against compose's 5/6 on t3-w06 C3, "
        "and 6-8 LM calls a section against 30",
        _composing_v2,
    ),
    "compose-read": GeneratorArm(
        "read tools AND write tools: the note is read, the section is composed",
        _composing_reader,
        reads_evidence=True,
    ),
    "agentic": GeneratorArm(
        "ReAct reads the note via tools",
        _reader(dspy.ReAct, "agentic"),
        reads_evidence=True,
    ),
    "agentic2": GeneratorArm(
        "ReActV2 (native tool calling)",
        _reader(dspy.ReActV2, "agentic2"),
        reads_evidence=True,
    ),
    "agentic-file": GeneratorArm(
        "one note file per step, read from disk",
        _workspace_reader("agentic-file"),
        notes=_notes_per_step,
        reads_evidence=True,
    ),
    "agentic-notebook": GeneratorArm(
        "one note per lesson, read from disk",
        _workspace_reader("agentic-notebook"),
        notes=_notes_per_lesson,
        reads_evidence=True,
    ),
}


def fingerprint_material(
    model: str | None = None,
    generator: str = "packed",
    repair: str = "rewrite",
    signatures: str = "shared",
    note_source: str = "raw",
    figures: str = "reference",
) -> dict[str, str]:
    """Everything that decides what a condition puts in front of the model, by name.

    Covers the DATA as well as the code. Hashing only the prompt-side source let a run on
    a changed eval set reuse an existing label and overwrite its ``run.json`` — the one
    thing the label exists to prevent.

    Returned as a NAMED map, not a blob, and recorded per run. A bare digest tells you two
    runs differ but never which input moved; recovering that by hand means bisecting the
    working tree against a label whose inputs were never written down.
    """
    builder = StudyPackConditionRequestBuilder()
    return {
        "arm.model": model or CONFIG.dspy_model,
        "arm.generator": generator,
        "arm.repair": repair,
        "arm.signatures": signatures,
        **{
            f"leveled.{sig.__name__}": str(sig.instructions) + "|" + ",".join(sig.input_fields)
            for sig in (
                SectionSignature,
                GroundedSectionSignature,
                ReadGroundedSectionSignature,
            )
        },
        "artefact_spec": revision_pack_spec("JSS1").model_dump_json(),
        "generate.instructions": str(GenerateStudyPackSectionSignature.instructions),
        **{
            f"instruction_summary.{code.value}": builder._instruction_summary(
                H1_CONDITION_PROFILES[code]
            )
            for code in CONDITIONS
        },
        "evidence._block_text": inspect.getsource(request_builder_module._block_text),
        "evidence._drawings_as_references": inspect.getsource(
            request_builder_module._drawings_as_references
        ),
        "prompt.prompt_unit": inspect.getsource(prompt_unit),
        "evidence._step_evidence": inspect.getsource(
            StudyPackConditionRequestBuilder._step_evidence
        ),
        # Validation decides what a failing pack is rewritten into, so it changes
        # what C3 ships even though no generation prompt moved.
        "critique.instructions": str(CritiqueStudyPackSectionSignature.instructions),
        "repair.instructions": str(RepairStudyPackSectionSignature.instructions),
        # What the critic is shown, like the evidence builder above: changing it
        # changes every finding without moving a prompt string.
        "critique.learner_view": inspect.getsource(learner_view),
        # Tool names and docstrings are prompt text; unhashed, two engines
        # sharing a signature shared one label and overwrote one run.json.
        "agentic.instructions": str(GenerateSectionByReadingSignature.instructions),
        "agentic.tools": _tool_material(reading_tools(_SPECIMEN_UNIT)),
        "agentic.file_tools": _tool_material(file_tools(Path("."))),
        "compose.task": COMPOSE_TASK,
        "compose.tools": _tool_material(composition_tools(SectionDraft(_SPECIMEN_UNIT))),
        "repair.edit.instructions": str(ReviseSectionByEditingSignature.instructions),
        "repair.edit.tools": _tool_material(editing_tools({"text": ""})),
        # Which agent loop drives a turn is not a prompt change, but it decides whether a
        # turn parses at all: prompt-parsed ReAct duds on this workload, ReActV2 does not.
        "arm.loops": f"{FileEditingReviser().loop.__name__}",
        "arm.note_source": note_source,
        "arm.figures": figures,
        # What was SAMPLED, not just what was prompted. dspy caches by default,
        # which makes a repeat replay the first draw and look reproducible.
        "arm.sampling": json.dumps(sampling_settings(), sort_keys=True),
        # Which provider served it. One model is served by many, and they differ in
        # capability and quantisation, so two runs on the same model are not
        # necessarily two runs on the same thing.
        "arm.provider": json.dumps(provider_routing(), sort_keys=True),
        # The cleaned notes are files, so hash their contents: editing one changes
        # what every grounded condition reads.
        "notes.clean": "".join(
            sorted(p.read_text(encoding="utf-8") for p in CLEAN_DIR.rglob("*.md"))
        )
        if note_source == "clean"
        else "",
        **{
            f"validation.{code.value}": H1_CONDITION_PROFILES[code].validation.model_dump_json()
            for code in CONDITIONS
        },
        **{
            f"plan.{case['lesson']}": case["plan_sha256"]
            for case in json.loads(EVAL_SET_PATH.read_text())["cases"]
        },
    }


def material_digests(
    model: str | None = None,
    generator: str = "packed",
    repair: str = "rewrite",
    signatures: str = "shared",
    note_source: str = "raw",
    figures: str = "reference",
) -> dict[str, str]:
    """One short digest per named input — the diffable form of a run's label."""
    return {
        name: hashlib.sha256(value.encode()).hexdigest()[:12]
        for name, value in fingerprint_material(
            model, generator, repair, signatures, note_source, figures
        ).items()
    }


def fingerprint(
    model: str | None = None,
    generator: str = "packed",
    repair: str = "rewrite",
    signatures: str = "shared",
    note_source: str = "raw",
    figures: str = "reference",
) -> str:
    """The run label: one digest over every named input, in declaration order."""
    material = [
        f"{name}\n{value}"
        for name, value in fingerprint_material(
            model, generator, repair, signatures, note_source, figures
        ).items()
    ]
    digest = hashlib.sha256("\n".join(material).encode()).hexdigest()[:10]
    return f"h1-{digest}"


def write_fingerprint(
    run_dir: Path, label: str, note: str = "", model: str | None = None, generator: str = "packed"
) -> None:
    """Record the label's inputs beside the run that used them.

    The per-input digests are what survive a change to how the label itself is
    computed: the joined digest moves, each input's digest does not.
    """
    record = {"label": label, "inputs": material_digests(model, generator)}
    if note:
        record["note"] = note
    (run_dir / "fingerprint.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")


def diff_fingerprints(left: str, right: str) -> int:
    """Name the inputs that differ between two runs — the question a digest can't answer."""
    loaded = {}
    for label in (left, right):
        path = RUNS_DIR / label / "fingerprint.json"
        if not path.exists():
            print(f"{label}: no fingerprint.json (run predates per-input recording)")
            return 1
        loaded[label] = json.loads(path.read_text())["inputs"]
    names = sorted(set(loaded[left]) | set(loaded[right]))
    changed = [n for n in names if loaded[left].get(n) != loaded[right].get(n)]
    if not changed:
        print(f"{left} and {right} were produced from identical inputs")
        return 0
    print(f"{len(changed)} of {len(names)} inputs differ:")
    for name in changed:
        print(f"  {name:34s} {loaded[left].get(name, '—')} -> {loaded[right].get(name, '—')}")
    return 0


def _evidence_record(units: list[Any]) -> list[dict[str, Any]]:
    """The exact evidence each unit was given, identified well enough to re-check.

    A character count alone cannot settle a later disagreement: when a re-derivation
    disagrees with a recorded total there is no way to tell which unit moved, or
    whether the excerpt itself changed. Digest per item, so it can.
    """
    return [
        {
            "unit_id": unit.unit_id,
            "source_ref": item.source_ref,
            "chars": len(item.excerpt),
            "sha256": hashlib.sha256(item.excerpt.encode()).hexdigest()[:12],
        }
        for unit in units
        for item in (unit.source_evidence or [])
    ]


def _pack_metrics(sections: list[Any]) -> dict[str, int]:
    blocks = [block for section in sections for block in section.blocks]
    text = "\n".join(block.text or "" for block in blocks)
    return {
        "sections": len(sections),
        "blocks": len(blocks),
        "chars": len(text),
        "blocks_with_source_refs": sum(1 for block in blocks if block.source_refs),
        "inline_ref_markers": len(_INLINE_REF.findall(text)),
        # Commands that reach the reader as a backslash, NOT every command in the
        # pack: this counted `\times` and `\text{` whether or not they were
        # delimited, so a correctly typeset pack scored as badly as a broken one.
        "raw_latex_markers": count_bare_math(text),
    }


def _validation_metrics(result: ConditionedGenerationResult) -> dict[str, Any]:
    """What validation actually did — the difference C3 is supposed to make.

    Reported from the FIRST pass: after a successful repair the final result is
    clean, so only the pre-repair record shows what was caught.
    """
    validation = result.validation_before_repair
    if validation is None:
        return {
            "validated": False,
            "passed": "",
            "repaired": "",
            "findings": 0,
            "findings_text": [],
        }
    failed = [check for check in validation.checks if not check.passed]
    findings = [item for check in failed for item in (check.details or {}).get("findings", [])]
    # Per round, because repair re-validates: a later round can flag a section the
    # first pass passed, and repairing it can cost far more than the finding was worth.
    per_round = [
        [
            item
            for check in round_result.checks
            if not check.passed
            for item in (check.details or {}).get("findings", [])
        ]
        for round_result in result.validation_rounds
    ]
    return {
        "validated": True,
        "passed": result.validation.passed if result.validation else "",
        "repaired": result.repaired,
        "findings": len(findings),
        "findings_text": findings,
        "failed_checks": ", ".join(check.check for check in failed),
        "repair_rounds": max(len(per_round) - 1, 0),
        "findings_per_round": [len(items) for items in per_round],
        "later_round_findings": [item for items in per_round[1:] for item in items],
    }


async def _incomplete_loops(trace_path: Path, before: int) -> list[str]:
    """Agent loops that stopped without submitting, which produce SHORT output silently."""
    if not trace_path.exists():
        return []
    lines = trace_path.read_text(encoding="utf-8").splitlines()[before:]
    reasons = []
    for line in lines:
        try:
            event = json.loads(line)
        except ValueError:
            continue
        reason = event.get("termination")
        if reason and reason not in COMPLETED and reason != "n/a":
            reasons.append(f"{event.get('kind', '?')}:{reason}")
    return reasons


async def _run_case(
    service: ConditionedStudyPackService,
    lesson: str,
    plan_dict: dict[str, Any],
    conditions: tuple[ConditionCode, ...],
    arm: dict[str, str],
) -> list[dict[str, Any]]:
    plan = SessionPlanView.model_validate(plan_dict)
    builder = StudyPackConditionRequestBuilder(figures=arm.get("figures", "reference"))
    rows: list[dict[str, Any]] = []
    for code in conditions:
        profile = H1_CONDITION_PROFILES[code]
        units = builder._build_units(plan=plan, profile=profile, learner_states={})
        evidence = [item for unit in units for item in (unit.source_evidence or [])]
        try:
            result = await service.generate_base(
                experiment_id="h1-condition-eval",
                lesson_id=lesson,
                session_plan=plan,
                profile=profile,
            )
        except AdapterParseError as error:
            # Output no adapter could read. That IS a property of this arm at this cell,
            # so record it and keep the rest of the run: one unparseable sample used to
            # kill every completed cell after it.
            #
            # Only this. An LMError — rate limit, billing, timeout, transport — says
            # nothing about the arm, and swallowing one would quietly fill the run with
            # skipped cells and make the arm look worse than it is. Those propagate and
            # stop the run, which is the honest outcome for an infrastructure failure.
            print(f"  {lesson:8} {code.value}  DREW A DUD: {type(error).__name__}: {error!s:.90}")
            continue
        rows.append(
            {
                "lesson": lesson,
                "condition": code.value,
                **arm,
                "units": len(units),
                "evidence_items": len(evidence),
                "evidence_chars": sum(len(item.excerpt) for item in evidence),
                "evidence_record": _evidence_record(units),
                **_pack_metrics(result.sections),
                **_validation_metrics(result),
                **score(
                    _NOTES.get(lesson, ""),
                    [section.model_dump(mode="json") for section in result.sections],
                ),
                "sections_json": [section.model_dump(mode="json") for section in result.sections],
            }
        )
        print(
            f"  {lesson:8s} {code.value}  "
            + "  ".join(
                f"{key}={rows[-1][key]}"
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
        for finding in rows[-1]["findings_text"]:
            print(f"           · {finding}")
    return rows


async def main_async(  # noqa: PLR0913 — one CLI arg each, threaded straight through
    label: str | None,
    lessons: list[str] | None,
    notes: str,
    model: str | None = None,
    generator: str = "packed",
    conditions: list[str] | None = None,
    repair: str = "rewrite",
    signatures: str = "shared",
    note_source: str = "raw",
    figures: str = "reference",
    repeats: int = 1,
    temperature: float = 0.0,
    provider: list[str] | None = None,
    ignore_provider: list[str] | None = None,
    require_parameters: bool = False,
) -> int:
    if not EVAL_SET_PATH.exists():
        raise SystemExit("no frozen eval set — run experiments.h1_condition_eval.dataset first")
    cases = json.loads(EVAL_SET_PATH.read_text())["cases"]
    if lessons:
        cases = [case for case in cases if case["lesson"] in lessons]
    run_conditions = tuple(
        code for code in CONDITIONS if not conditions or code.value in conditions
    )
    # litellm reads the provider key from the process environment, and a bare
    # ``python -m`` run has nothing that puts it there (``app.main`` does it for
    # the API process). Without this every uncached call 401s.
    load_dotenv(override=False)
    set_model_override(model)
    if provider:
        # A positive pin has to be expressed as excluding everyone else — see
        # openrouter_routing. Resolved once, against the live endpoint listing.
        set_provider_routing(**pin_to(model or CONFIG.dspy_model, provider))
    else:
        set_provider_routing(ignore=ignore_provider, require_parameters=require_parameters or None)
    if note_source == "clean":
        cleaned = []
        for case in cases:
            plan = dict(case["plan"])
            plan["lesson_key"] = case["lesson"]
            plan, edits = clean_plan(plan)
            for edit in edits:
                print(f"  {case['lesson']}/{edit}")
            cleaned.append({**case, "plan": plan})
        cases = cleaned
    label = label or fingerprint(model, generator, repair, signatures, note_source, figures)
    arm = {
        "model": model or "config-default",
        "generator": generator,
        "repair": repair,
        "signatures": signatures,
        "note_source": note_source,
        "figures": figures,
    }
    print(
        f"run label: {label}   arm: {arm['generator']}/{arm['model']}   "
        f"conditions: {[c.value for c in run_conditions]}   "
        f"lessons: {[case['lesson'] for case in cases]}"
    )
    arm_spec = GENERATOR_ARMS[generator]
    unsupported = [
        code.value for code in run_conditions if not arm_spec.supports(H1_CONDITION_PROFILES[code])
    ]
    if unsupported:
        raise SystemExit(
            f"--generator {generator} reads evidence through tools, and {unsupported} have none. "
            f"Its reading tools would list nothing while its task orders the model to read. "
            f"Use --generator compose to vary the output channel at those conditions."
        )
    # Fresh draws per repeat, and a recorded temperature rather than a
    # provider default.
    set_sampling_override(cache=False, temperature=temperature)
    # Sees the loop failures dspy handles internally — a recovered parse retry, a
    # ReActV2 loop that gave up and still returned a short section.
    observer = LoopObserver()
    dspy.configure(callbacks=[*(getattr(dspy.settings, "callbacks", None) or []), observer])
    dspy.configure(lm=build_dspy_lm())
    tracing.start_capture()
    # Every (lesson, condition) cell is independent — run them concurrently under
    # a cap so wall-clock is a few slowest cells, not the sum of all of them.
    gate = asyncio.Semaphore(6)

    # One client for every collaborator in a cell, as live_study_pack_service does:
    # three separately-built ones could disagree about model, routing or sampling,
    # and the run records a single answer for all three.
    lm = build_dspy_lm()

    def _service(case: dict[str, Any], code: ConditionCode) -> ConditionedStudyPackService:
        return ConditionedStudyPackService(
            builder=StudyPackConditionRequestBuilder(figures=figures),
            generator=arm_spec.build(
                profile=H1_CONDITION_PROFILES[code],
                case=case,
                workspace_root=RUNS_DIR / label / "workspace" / code.value / case["lesson"],
                signatures=signatures,
            ),
            personaliser=ExperimentStudyPackPersonaliser(lm=lm),
            critic=StudyPackCritic(lm=lm),
            reviser=FileEditingReviser() if repair == "edit" else None,
        )

    async def _cell(case: dict[str, Any], code: ConditionCode) -> list[dict[str, Any]]:
        # One re-draw before the run dies. Every cell here is a stochastic LM call
        # and the failures are draw-shaped — a section the adapter could not parse,
        # a repair whose answer did not fit its schema. ``gather`` discards the
        # results of every sibling when one raises, so a single unlucky draw has
        # cost a complete 72-cell run. A cell that fails TWICE still ends the run:
        # the design is paired, and a report missing a (lesson, condition) cell
        # reads as a smaller study rather than a broken one.
        async with gate:
            try:
                return await _run_case(
                    _service(case, code), case["lesson"], case["plan"], (code,), arm
                )
            except Exception as error:  # noqa: BLE001 — anything here is a lost draw
                print(f"  {case['lesson']:8s} {code.value}  re-drawing after {error!r}")
                return await _run_case(
                    _service(case, code), case["lesson"], case["plan"], (code,), arm
                )

    # Every arm here is stochastic — the appearance of determinism was the dspy
    # cache. Repeats are how a margin becomes a claim.
    cell_rows = []
    for repeat in range(1, repeats + 1):
        if repeats > 1:
            print(f"  --- repeat {repeat}/{repeats}")
        batch = await asyncio.gather(
            *(_cell(case, code) for case in cases for code in run_conditions)
        )
        for cell in batch:
            for row in cell:
                row["repeat"] = repeat
        cell_rows += batch
    order = {code.value: i for i, code in enumerate(run_conditions)}
    rows: list[dict[str, Any]] = sorted(
        (row for cell in cell_rows for row in cell),
        key=lambda r: (r.get("repeat", 1), r["lesson"], order[r["condition"]]),
    )

    run_dir = RUNS_DIR / label
    run_dir.mkdir(parents=True, exist_ok=True)
    print(f"  loops: {observer.summary()}")
    if observer.abandoned_loops:
        print(
            f"  WARNING {observer.abandoned_loops} loop(s) gave up without submitting. "
            "Those sections are SHORT, not failed, so their recall understates the arm."
        )
    eaten = _eaten_commands(rows)
    if eaten:
        print(
            f"  WARNING {len(eaten)} block(s) carry a control character where a LaTeX "
            f"command should be: {sorted(set(eaten))}. A reader sees '4 imes 5'."
        )
    write_fingerprint(run_dir, label, model=model, generator=generator)
    traces = tracing.drain()
    if traces:
        (run_dir / "traces.jsonl").write_text(
            "\n".join(json.dumps(t, ensure_ascii=False) for t in traces) + "\n",
            encoding="utf-8",
        )
        print(f"captured {len(traces)} agent traces -> traces.jsonl")
    # WHICH lesson plans this run generated from. Without it a run cannot be traced to a
    # data version: the six plans were corrected repeatedly on 2026-08-09 and the only way
    # left to tell which runs predated which fix was comparing file timestamps, which do
    # not survive a copy. ``dataset.py`` already hashes every plan as it freezes them.
    plans_used = {
        case["lesson"]: case["plan_sha256"]
        for case in json.loads(EVAL_SET_PATH.read_text())["cases"]
    }
    (run_dir / "run.json").write_text(
        json.dumps(
            {"label": label, "plans": plans_used, "cases": rows}, indent=2, ensure_ascii=False
        )
        + "\n",
        encoding="utf-8",
    )
    log_path = append_run(
        label,
        [
            {k: v for k, v in row.items() if k not in ("sections_json", "evidence_record")}
            for row in rows
        ],
        notes=notes,
    )
    print(f"\nwrote {run_dir}/run.json and appended {len(rows)} rows to {log_path.name}")
    return 0


_EATEN = re.compile(r"[\t\b\f][a-zA-Z]")


def _eaten_commands(rows: list[dict]) -> list[str]:
    r"""Cells whose prose still carries a control character where a command belongs.

    ``\times`` with one backslash is valid JSON, so the parse returns a tab and ``imes``
    and the reader gets "4 imes 5". Twenty-three reached the 2026-08-09 runs and were
    found by a blinded judge weeks later, not by anything here. Repaired at generation
    now; this is what says so, run by run, rather than leaving it to be noticed again.
    """
    return [
        f"{row['lesson']}/{row['condition']}"
        for row in rows
        for section in row.get("sections_json") or []
        for block in section.get("blocks") or []
        if _EATEN.search(block.get("text") or "")
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--label", help="name this run instead of fingerprinting the code")
    parser.add_argument("--lessons", nargs="*", help="restrict to these lesson keys")
    parser.add_argument("--notes", default="", help="what this run is testing")
    parser.add_argument(
        "--diff", nargs=2, metavar=("LEFT", "RIGHT"), help="name the inputs two runs differ on"
    )
    parser.add_argument(
        "--model", default=None, help="LM override, e.g. deepseek/deepseek-v4-flash"
    )
    parser.add_argument(
        "--generator",
        default="packed",
        choices=tuple(GENERATOR_ARMS),
        help="; ".join(f"{name} = {arm.describe}" for name, arm in GENERATOR_ARMS.items()),
    )
    parser.add_argument("--conditions", nargs="*", help="restrict to these condition codes")
    parser.add_argument(
        "--repeats",
        type=int,
        default=1,
        help="draws per cell; every arm is stochastic, so a margin needs more than one",
    )
    parser.add_argument(
        "--temperature",
        type=float,
        default=0.0,
        help="pinned and fingerprinted rather than left to the provider default",
    )
    parser.add_argument(
        "--figures",
        default="source",
        choices=("reference", "source"),
        help=(
            "source (default) = her note verbatim, drawings included — a model reads "
            "TikZ, and on a construction lesson it IS the method; reference = drawings "
            "replaced by a pointer plus whatever is written on them (an ablation)"
        ),
    )
    parser.add_argument(
        "--note-source",
        default="clean",
        choices=("raw", "clean"),
        help=(
            "clean (default) = the hand-edited note files, read verbatim; raw = the "
            "transcription as frozen, with its review commentary still in it"
        ),
    )
    parser.add_argument(
        "--provider",
        nargs="*",
        help=(
            "pin this run to these OpenRouter providers, e.g. amazon-bedrock. Expressed "
            "as excluding every other provider, because OpenRouter does not honour a "
            "positive pin; `.../models/<id>/endpoints` lists who serves a model"
        ),
    )
    parser.add_argument(
        "--ignore-provider",
        nargs="*",
        help="provider slugs to route around, e.g. cerebras when its shared pool is 429ing",
    )
    parser.add_argument(
        "--require-parameters",
        action="store_true",
        help=(
            "only let providers that DECLARE support for every parameter sent serve this "
            "run. Off by default: it filters on declared support, and amazon-bedrock does "
            "not advertise response_format though it answers one, so requiring it leaves "
            "no eligible endpoint at all"
        ),
    )
    parser.add_argument(
        "--repair",
        default="rewrite",
        choices=("rewrite", "edit"),
        help="rewrite = whole-section repair; edit = agentic file editing (span-local)",
    )
    parser.add_argument(
        "--signatures",
        default="shared",
        choices=("shared", "leveled"),
        help=(
            "shared = one signature, unused fields present-but-empty; "
            "leveled = per-level signatures, unused fields absent, task per level"
        ),
    )
    args = parser.parse_args()
    if args.diff:
        return diff_fingerprints(*args.diff)
    return asyncio.run(
        main_async(
            args.label,
            args.lessons,
            args.notes,
            args.model,
            args.generator,
            args.conditions,
            args.repair,
            args.signatures,
            args.note_source,
            args.figures,
            args.repeats,
            args.temperature,
            args.provider,
            args.ignore_provider,
            args.require_parameters,
        )
    )


if __name__ == "__main__":
    raise SystemExit(main())
