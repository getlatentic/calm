"""``calm notes``: each learner's revision note, adapted from the class note to their answers.

calm notes plan.json materials/ --class-test test.json --answers answers.csv --textbook ...

``class-test.json`` lists the test's items: each one's objective, stem, options, correct option,
and the misconception each wrong option shows. ``answers.csv`` has one row per answer, with the
columns ``student_id``, ``item_id`` and ``selected_option``. A learner's note is grounded as the
class note was: in the lesson note, when ``materials/`` holds one.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
from collections import defaultdict
from dataclasses import dataclass, replace
from pathlib import Path

from calm.cli.files import read_object, write_object
from calm.json_types import JsonObject
from calm.learners.answers import ClassTestItem, ExitAssessmentAnswer, grade_answers
from calm.learners.building import LearnerStateService
from calm.learners.scoring import score_objective_diagnostic
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note.domain.expert_sources import ExpertSources
from calm.revision_note.domain.generation_policy import PERSONALISED_REVIEW_PACK_POLICY
from calm.revision_note.domain.section.schemas import ReviewPackSection
from calm.revision_note.learner_state_input import learner_inputs_from
from calm.revision_note.personalise import PersonaliseReviewPack
from calm.revision_note.request.lesson_note_input import with_lesson_note
from calm.revision_note.request.sources import LessonSources, resolve_lesson_sources
from calm.sources import TextbookFile
from calm.specification.shipped.seed import seed_specification
from calm.specification.types import ArtefactType

from calm_dspy.cli.models import language_model, with_model_transport
from calm_dspy.revision_note.programs import learner_note_personaliser, section_collaborators

_ANSWER_COLUMNS = ("student_id", "item_id", "selected_option")


def add_notes_command(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    notes = commands.add_parser("notes", help="write each learner's revision note")
    notes.add_argument("plan", type=Path, help="the plan, as calm plan writes it")
    notes.add_argument("materials", type=Path, help="the folder calm materials wrote")
    notes.add_argument("--class-test", type=Path, required=True, help="the test's items, as JSON")
    notes.add_argument("--answers", type=Path, required=True, help="the learners' answers, CSV")
    notes.add_argument("--textbook", type=Path, required=True, help="textbook records")
    notes.add_argument("--out", type=Path, default=Path("notes"))
    notes.add_argument("--model", required=True, help="a LiteLLM model id, e.g. openai/gpt-4o")
    notes.add_argument("--log", type=Path, help="write every model call to this JSON Lines file")
    notes.set_defaults(run=with_model_transport(_notes))


def _notes(args: argparse.Namespace) -> int:
    asyncio.run(_write_notes(args))
    return 0


async def _write_notes(args: argparse.Namespace) -> None:
    items = class_test_items(read_object(args.class_test))
    answers = learner_answers(args.answers)
    class_note = await _class_note(args)
    personaliser = learner_note_personaliser(
        section_collaborators(language_model(args.model, log=args.log))
    )
    for student_id, chosen in answers.items():
        note = await _learner_note(personaliser, class_note, student_id, items, chosen)
        write_object(args.out / f"{student_id}.json", note)
    print(args.out)


async def _learner_note(
    personaliser: PersonaliseReviewPack,
    class_note: ClassNote,
    student_id: str,
    items: dict[str, ClassTestItem],
    chosen: list[ExitAssessmentAnswer],
) -> JsonObject:
    """One learner's note: their answers graded, scored by objective, and the note adapted."""
    graded = grade_answers(items, chosen)
    if not graded:
        raise ValueError(f"{student_id}: no answer is to an item of the class test")
    results = score_objective_diagnostic(graded).model_dump(mode="json", exclude_none=True)
    state = LearnerStateService().build(
        student_id=student_id, student_profile=None, diagnostic_results=results
    )
    learner = learner_inputs_from(state)
    note = await personaliser.personalise(
        session_plan=class_note.plan,
        base_sections=class_note.sections,
        learner_states=learner.states,
        marked_questions=learner.marked_questions,
        base_pack_id=class_note.note_id,
        focal_learner_id=student_id,
        policy=PERSONALISED_REVIEW_PACK_POLICY,
        session_signals=learner.signals,
        sources=class_note.sources,
        specification=seed_specification(ArtefactType.POST_CLASS_REVIEW_PACK.value),
    )
    return {"bands": learner.bands, **note.model_dump(mode="json")}


@dataclass(frozen=True)
class ClassNote:
    """The class revision note a learner's is adapted from, and what it was grounded in."""

    note_id: str
    plan: SessionPlanView
    sections: list[ReviewPackSection]
    sources: LessonSources


async def _class_note(args: argparse.Namespace) -> ClassNote:
    """The class note, with its plan and sources as it read them: the lesson note's, if any."""
    session_plan = read_object(args.plan)
    lesson_note = args.materials / "lesson-note.json"
    expert = ExpertSources.TEXTBOOK
    if lesson_note.is_file():
        expert = ExpertSources.LESSON_NOTE
        written = _list(read_object(lesson_note), "sections")
        notes = {str(s["step_id"]): str(s["body"]) for s in written if isinstance(s, dict)}
        session_plan = with_lesson_note(session_plan, notes)
    plan = SessionPlanView.model_validate(session_plan)
    sources = await resolve_lesson_sources(TextbookFile(args.textbook), plan)
    class_note = read_object(args.materials / "revision-note.json")
    return ClassNote(
        note_id=f"class:{args.plan.stem}",
        plan=plan,
        sections=[ReviewPackSection.model_validate(s) for s in _list(class_note, "sections")],
        sources=replace(sources, expert=expert),
    )


def class_test_items(record: JsonObject) -> dict[str, ClassTestItem]:
    """The class test's items by ID, from ``{"items": [...]}``."""
    items = [ClassTestItem.model_validate(item) for item in _list(record, "items")]
    if not items:
        raise ValueError("the class test lists no items")
    return {item.item_id: item for item in items}


def learner_answers(path: Path) -> dict[str, list[ExitAssessmentAnswer]]:
    """Each learner's answers, in the order the file lists the learners."""
    by_learner: dict[str, list[ExitAssessmentAnswer]] = defaultdict(list)
    with path.open(encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)
        missing = set(_ANSWER_COLUMNS) - set(reader.fieldnames or ())
        if missing:
            raise ValueError(f"{path} needs the columns {', '.join(_ANSWER_COLUMNS)}")
        for row in reader:
            by_learner[row["student_id"]].append(
                ExitAssessmentAnswer(item_id=row["item_id"], selected_option=row["selected_option"])
            )
    return dict(by_learner)


def _list(record: JsonObject, key: str) -> list[JsonObject]:
    value = record.get(key)
    if not isinstance(value, list):
        raise ValueError(f"{key} is a list")
    return [entry for entry in value if isinstance(entry, dict)]
