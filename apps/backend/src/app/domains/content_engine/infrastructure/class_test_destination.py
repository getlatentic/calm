"""Save a finished class-test draft as the lesson's class test: the rows grading reads."""

from __future__ import annotations

import json
import re

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.retry import run_with_deadlock_retry
from app.domains.artefacts.core.domain.specification import (
    ContentSpecification,
    specification_ref,
)
from app.domains.assessments.application.diagnostic_generator import DiagnosticMCQItem
from app.domains.assessments.application.diagnostic_service import (
    SUBTOPIC_SQL,
    ApprovedLessonNotes,
    ClassTestMaterialRecords,
)
from app.domains.assessments.application.exit_ticket_payload import exit_ticket_payload
from app.domains.assessments.application.item_reader import (
    ItemReader,
    ItemToRead,
    reads_as_keyed,
)
from app.domains.assessments.domain.item_checks import is_sound, says_what_it_asks
from app.domains.content_engine.domain.draft import Draft, DraftError
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.shared.json_types import JsonObject, JsonValue
from app.shared.session_plan_view import SessionPlanView

_LETTERS = ("A", "B", "C", "D")
_CODE = re.compile(r"^[a-z][a-z0-9]*(_[a-z0-9]+)*$")


def _questions(part: JsonObject) -> list[JsonObject]:
    questions = part.get("questions")
    return [q for q in questions if isinstance(q, dict)] if isinstance(questions, list) else []


def _item(question: JsonObject) -> DiagnosticMCQItem:
    """The question as the pipeline writes an item: lettered options, a key, codes."""
    given = question.get("options")
    options = (
        {letter: str(given.get(letter.lower(), "")) for letter in _LETTERS}
        if isinstance(given, dict)
        else {}
    )
    codes: dict[str, str] = {}
    distractors = question.get("distractors")
    for entry in distractors if isinstance(distractors, list) else []:
        if isinstance(entry, dict):
            codes[str(entry.get("option"))] = str(entry.get("misconception_code", "")).strip()
    return DiagnosticMCQItem(
        stem=str(question.get("stem", "")).strip(),
        options=options,
        correct_option=str(question.get("correct_option", "")).strip(),
        distractor_misconceptions=codes,
        difficulty=question.get("difficulty"),  # type: ignore[arg-type]
    )


def _problems(where: str, item: DiagnosticMCQItem) -> list[str]:
    wrong = [letter for letter in _LETTERS if letter != item.correct_option]
    found: list[str] = []
    if not is_sound(item.options, item.correct_option):
        found.append(f"{where}: the options must differ and the correct option must be one of A-D")
    if not says_what_it_asks(item.stem, item.options):
        found.append(f"{where}: print the numbers the question is about in the stem")
    if sorted(item.distractor_misconceptions) != wrong:
        found.append(
            f"{where}: give a misconception code for each wrong option: {', '.join(wrong)}"
        )
    found += [
        f"{where}: the misconception code {code!r} for {letter} is snake_case"
        for letter, code in item.distractor_misconceptions.items()
        if not _CODE.match(code)
    ]
    return found


class ClassTestDestination:
    """The questions are stored as the pipeline stores them, so grading reads them unchanged."""

    def __init__(
        self,
        materials: ClassTestMaterialRecords,
        lesson_notes: ApprovedLessonNotes,
        reader: ItemReader | None = None,
    ) -> None:
        self._materials = materials
        self._lesson_notes = lesson_notes
        self._reader = reader

    async def issues(self, db: AsyncSession, draft: Draft) -> list[str]:
        found: list[str] = []
        for unit, part in draft.written():
            questions = _questions(part)
            for number, question in enumerate(questions, start=1):
                found += _problems(f"{unit.unit_id} question {number}", _item(question))
            stems = [str(q.get("stem", "")).strip() for q in questions]
            if len(set(stems)) != len(stems):
                found.append(f"{unit.unit_id}: two questions have the same stem")
        return found

    def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(
        self, db: AsyncSession, draft: Draft, spec: ContentSpecification, generator: JsonObject
    ) -> str:
        plan_version_id = draft.plan_version_id
        if plan_version_id is None:
            raise DraftError("a class test is made from a plan version")
        if draft.saved_as is not None:
            raise DraftError("a class test is revised in its chat, not drafted again")
        if problems := await self.issues(db, draft):
            raise DraftError("the class test cannot be saved yet: " + "; ".join(problems))
        row = (await db.execute(SUBTOPIC_SQL, {"version_id": plan_version_id})).first()
        if row is None or not row[0]:
            raise DraftError("the plan version has no subtopic")
        raw = json.loads(row[1]) if isinstance(row[1], str) else row[1]
        plan = SessionPlanView.model_validate(raw)
        payloads = await self._payloads(db, draft, plan_version_id, str(row[0]), plan)
        refs: JsonObject = {
            **specification_ref(spec),
            "origin": "generated",
            "generator": generator,
            "engine": {"draft_id": draft.draft_id},
        }

        async def persist() -> str:
            await db.execute(
                delete(ExitTicketItem).where(ExitTicketItem.plan_version_id == plan_version_id)
            )
            db.add_all([ExitTicketItem(**payload) for payload in payloads])
            record = await self._materials.ensure(
                db, plan_version_id=plan_version_id, source="generated"
            )
            record.artefact_refs = {**(record.artefact_refs or {}), **refs}  # type: ignore[attr-defined]
            await db.commit()
            return str(record.artefact_id)  # type: ignore[attr-defined]

        return await run_with_deadlock_retry(db, persist)

    async def _payloads(
        self,
        db: AsyncSession,
        draft: Draft,
        plan_version_id: str,
        subtopic_id: str,
        plan: SessionPlanView,
    ) -> list[dict[str, object]]:
        taught = await self._taught(db, plan_version_id, plan)
        objectives = {
            o.lesson_objective_id: o.objective_text or "" for o in plan.lesson_plan_objectives
        }
        payloads: list[dict[str, object]] = []
        for unit, part in draft.written():
            for question in _questions(part):
                item = _item(question)
                await self._refuse_a_second_right_answer(
                    item, objectives.get(unit.unit_id, ""), taught, plan
                )
                payloads.append(
                    exit_ticket_payload(
                        item,
                        subtopic_id=subtopic_id,
                        plan_version_id=plan_version_id,
                        lesson_objective_id=unit.unit_id,
                    )
                )
        return payloads

    async def _taught(self, db: AsyncSession, plan_version_id: str, plan: SessionPlanView) -> str:
        note = await self._lesson_notes.text(db, plan_version_id)
        if note:
            return note
        steps: list[JsonValue] = [
            step.model_dump(mode="json", exclude_none=True) for step in plan.steps
        ]
        return json.dumps(steps, ensure_ascii=False)

    async def _refuse_a_second_right_answer(
        self, item: DiagnosticMCQItem, objective_text: str, taught: str, plan: SessionPlanView
    ) -> None:
        if self._reader is None:
            return
        read = await self._reader.correct_options(
            ItemToRead(
                lesson=taught,
                objective_text=objective_text,
                subject=plan.subject or "Mathematics",
                grade=plan.grade or "JSS1",
                stem=item.stem,
                options=item.options,
            )
        )
        if not reads_as_keyed(read, item.correct_option):
            raise DraftError(
                f"a second reader found {', '.join(sorted(read)) or 'no option'} right for "
                f"{item.stem!r}, not only {item.correct_option}: rewrite the question"
            )
