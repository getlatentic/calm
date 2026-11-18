"""``calm plan`` and ``calm materials``: a lesson's plan and its class materials, from files.

calm plan --lesson lesson.json --curriculum curriculum.json --textbook textbook.jsonl --model ID
calm materials plan.json --textbook textbook.jsonl --model ID [--expert lesson-note|textbook|both]
"""

from __future__ import annotations

import argparse
import asyncio
import json
from dataclasses import replace
from pathlib import Path

from calm.cli.models import language_model
from calm.json_types import JsonObject
from calm.lesson_note.draft import DraftLessonNote
from calm.lesson_note.dspy.write_note_step import DSPyNoteStepWriter
from calm.lesson_plan.generation import LessonGenerationService
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note.domain.expert_sources import ExpertSources
from calm.revision_note.domain.generation_policy import BASE_REVIEW_PACK_POLICY
from calm.revision_note.programs import base_note_generator, section_collaborators
from calm.revision_note.request.lesson_note_input import with_lesson_note
from calm.revision_note.request.sources import resolve_lesson_sources
from calm.sources import TextbookFile
from calm.specification.shipped.seed import seed_specification
from calm.specification.types import ArtefactType

_GROUNDING = ("manual_linkage", "curriculum_only")


def add_lesson_commands(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    plan = commands.add_parser("plan", help="generate a lesson plan from files")
    plan.add_argument("--lesson", type=Path, required=True, help="the lesson's scope, as JSON")
    plan.add_argument("--curriculum", type=Path, required=True, help="its curriculum, as JSON")
    plan.add_argument("--textbook", type=Path, required=True, help="textbook records, JSON Lines")
    plan.add_argument("--grounding", choices=_GROUNDING, default=_GROUNDING[0])
    plan.add_argument("--out", type=Path, default=Path("plan.json"))
    _model_arguments(plan)
    plan.set_defaults(run=_plan)

    materials = commands.add_parser("materials", help="write a plan's lesson and revision notes")
    materials.add_argument("plan", type=Path, help="a plan, as calm plan writes it")
    materials.add_argument("--textbook", type=Path, required=True, help="textbook records")
    materials.add_argument(
        "--expert",
        choices=[sources.value for sources in ExpertSources],
        default=ExpertSources.LESSON_NOTE.value,
        help="what the revision note is grounded in",
    )
    materials.add_argument("--out", type=Path, default=Path("materials"))
    _model_arguments(materials)
    materials.set_defaults(run=_materials)


def _model_arguments(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--model", required=True, help="a LiteLLM model id, e.g. openai/gpt-4o")
    parser.add_argument("--log", type=Path, help="write every model call to this JSON Lines file")


def _plan(args: argparse.Namespace) -> int:
    generator = LessonGenerationService(lm=language_model(args.model, log=args.log))
    generated = asyncio.run(
        generator.generate(
            session_context=_object(args.lesson),
            curriculum_context=_object(args.curriculum),
            reference_context=TextbookFile(args.textbook).records,
            grounding_mode=args.grounding,
        )
    )
    _write(args.out, generated.session_plan)
    _write(args.out.with_suffix(".run.json"), generated.run_metadata)
    print(args.out)
    violations = generated.run_metadata.get("semantic_violations")
    for violation in violations if isinstance(violations, list) else []:
        print(f"needs review: {violation}")
    return 0


def _materials(args: argparse.Namespace) -> int:
    asyncio.run(_write_materials(args))
    return 0


async def _write_materials(args: argparse.Namespace) -> None:
    """The lesson note first, then the revision note grounded in it as ``--expert`` says."""
    lm = language_model(args.model, log=args.log)
    expert = ExpertSources(args.expert)
    session_plan = _object(args.plan)
    plan = SessionPlanView.model_validate(session_plan)
    plan_id = str(session_plan.get("plan_id") or args.plan.stem)
    if expert is not ExpertSources.TEXTBOOK:
        note = await DraftLessonNote(DSPyNoteStepWriter(lm=lm)).draft(
            plan=plan,
            plan_version_id=plan_id,
            specification=seed_specification(ArtefactType.LESSON_NOTE.value),
        )
        _write(args.out / "lesson-note.json", note.model_dump(mode="json"))
        sections = {section.step_id: section.body for section in note.sections}
        plan = SessionPlanView.model_validate(with_lesson_note(session_plan, sections))
    sources = await resolve_lesson_sources(TextbookFile(args.textbook), plan)
    revision_note = await base_note_generator(section_collaborators(lm)).generate(
        session_plan=plan,
        policy=BASE_REVIEW_PACK_POLICY,
        sources=replace(sources, expert=expert),
        specification=seed_specification(ArtefactType.POST_CLASS_REVIEW_PACK.value),
    )
    _write(args.out / "revision-note.json", revision_note.model_dump(mode="json"))
    print(args.out)


def _object(path: Path) -> JsonObject:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"{path} holds a JSON object")
    return value


def _write(path: Path, value: JsonObject) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
