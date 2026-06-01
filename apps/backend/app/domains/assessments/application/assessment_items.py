"""Graded exit-ticket assessment: generate questions, serve them, grade answers.

This is the REAL assessment the student takes BEFORE their study pack: actual
multiple-choice questions per lesson objective (not a self-rating). Grading the
answers yields per-objective mastery, which becomes the objective-indexed learner
state that drives P1 personalisation. The flow is:

    generate items (once per plan) -> student answers -> grade -> per-objective
    mastery -> ExitTicketSubmission(results_json = objective-indexed) -> study pack.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.assessments.application.item_generator import (
    ExitTicketItemGenerator,
    normalise_options,
)
from app.domains.assessments.infrastructure.repository import AssessmentRepository
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.models.student_item_response import StudentItemResponse
from app.domains.assessments.schemas import (
    AssessmentItemView,
    AssessmentOption,
    AssessmentView,
    GradeAssessmentRequest,
    GradeAssessmentResponse,
    ObjectiveScore,
)
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class AssessmentError(Exception):
    status_code: int
    detail: str


def _session_plan(plan_version) -> JsonObject:
    payload = getattr(plan_version, "session_plan", None)
    return payload if isinstance(payload, dict) else {}


def _objectives(plan_version) -> list[JsonObject]:
    objectives = _session_plan(plan_version).get("lesson_plan_objectives")
    if not isinstance(objectives, list):
        return []
    return [obj for obj in objectives if isinstance(obj, dict)]


def _lesson_context(plan_version) -> str:
    """Flatten the plan's core-step content/blocks into grounding text for item gen."""
    steps = _session_plan(plan_version).get("steps")
    parts: list[str] = []
    if isinstance(steps, list):
        for step in steps:
            if not isinstance(step, dict) or step.get("step_kind") != "core":
                continue
            if step.get("content"):
                parts.append(str(step["content"]))
            for block in step.get("blocks") or []:
                if isinstance(block, dict) and block.get("type") == "explanation":
                    parts.append(str(block.get("content") or ""))
    return "\n\n".join(part for part in parts if part.strip())


class AssessmentItemsService:
    """Generates, serves, and grades the pre-pack assessment."""

    def __init__(
        self,
        repository: AssessmentRepository | None = None,
        generator: ExitTicketItemGenerator | None = None,
    ) -> None:
        self.repository = repository or AssessmentRepository()
        self._generator = generator

    def _gen(self) -> ExitTicketItemGenerator:
        if self._generator is None:
            self._generator = ExitTicketItemGenerator()
        return self._generator

    async def generate_items(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        items_per_objective: int,
        force: bool,
    ) -> list[ExitTicketItem]:
        plan_version = await self.repository.get_plan_version(db, plan_version_id)
        if plan_version is None:
            raise AssessmentError(404, "plan_version_not_found")
        existing = await self.repository.list_items_for_plan(db, plan_version_id)
        if existing and not force:
            return existing

        session_plan = _session_plan(plan_version)
        subject = f"{session_plan.get('subject', '')} {session_plan.get('grade', '')}".strip()
        subtopic_id = await self.repository.resolve_subtopic_id(db, plan_version_id)
        if not subtopic_id:
            raise AssessmentError(409, "subtopic_not_resolvable")
        lesson_context = _lesson_context(plan_version)

        new_items: list[ExitTicketItem] = []
        for objective in _objectives(plan_version):
            objective_id = str(objective.get("lesson_objective_id") or "").strip()
            objective_text = str(objective.get("objective_text") or "").strip()
            if not objective_id or not objective_text:
                continue
            generated = await self._gen().generate_for_objective(
                subject=subject,
                objective_text=objective_text,
                lesson_context=lesson_context,
                item_count=items_per_objective,
            )
            for item in generated:
                options, correct_key = normalise_options(item)
                new_items.append(
                    ExitTicketItem(
                        subtopic_id=subtopic_id,
                        plan_version_id=plan_version_id,
                        lesson_objective_id=objective_id,
                        stem=item.stem.strip(),
                        correct_option=correct_key,
                        options=options,
                        difficulty=item.difficulty,
                        created_at=datetime.now(timezone.utc),
                    )
                )
        if not new_items:
            raise AssessmentError(409, "no_items_generated")
        return await self.repository.save_items(db, new_items)

    async def get_assessment_for_student(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
    ) -> AssessmentView:
        """The student-facing assessment — questions + options, NO correct answers."""
        plan_version = await self.repository.get_plan_version(db, plan_version_id)
        if plan_version is None:
            raise AssessmentError(404, "plan_version_not_found")
        items = await self.repository.list_items_for_plan(db, plan_version_id)
        if not items:
            raise AssessmentError(404, "assessment_not_generated")
        objective_text = {
            str(obj.get("lesson_objective_id")): str(obj.get("objective_text") or "")
            for obj in _objectives(plan_version)
        }
        session_plan = _session_plan(plan_version)
        return AssessmentView(
            plan_version_id=plan_version_id,
            subject=session_plan.get("subject"),
            subtopic=session_plan.get("subtopic"),
            item_count=len(items),
            items=[
                AssessmentItemView(
                    item_id=str(item.id),
                    lesson_objective_id=item.lesson_objective_id,
                    objective_text=objective_text.get(item.lesson_objective_id or ""),
                    stem=item.stem,
                    options=[
                        AssessmentOption(key=key, text=str(text))
                        for key, text in sorted((item.options or {}).items())
                    ],
                )
                for item in items
            ],
        )

    async def grade(
        self,
        *,
        db: AsyncSession,
        request: GradeAssessmentRequest,
    ) -> GradeAssessmentResponse:
        if await self.repository.get_student(db, request.student_id) is None:
            raise AssessmentError(404, "student_not_found")
        items = await self.repository.list_items_for_plan(db, request.plan_version_id)
        if not items:
            raise AssessmentError(404, "assessment_not_generated")
        choice_by_id = {answer.item_id: answer.choice.strip().upper() for answer in request.answers}

        responses: list[StudentItemResponse] = []
        per_objective: dict[str, list[int]] = defaultdict(list)
        total_correct = 0
        for item in items:
            objective_id = item.lesson_objective_id or "unknown"
            choice = choice_by_id.get(str(item.id))
            is_correct = bool(choice and choice == item.correct_option.strip().upper())
            per_objective[objective_id].append(1 if is_correct else 0)
            total_correct += int(is_correct)
            responses.append(
                StudentItemResponse(
                    item_id=item.id,
                    student_id=request.student_id,
                    lesson_delivery_id=None,
                    choice=choice or "",
                    is_correct=is_correct,
                    score=1.0 if is_correct else 0.0,
                    submitted_at=datetime.now(timezone.utc),
                )
            )
        await self.repository.save_item_responses(db, responses)

        objective_scores = [
            ObjectiveScore(
                lesson_objective_id=objective_id,
                correct=sum(marks),
                total=len(marks),
                mastery=round(sum(marks) / len(marks), 3) if marks else 0.0,
            )
            for objective_id, marks in per_objective.items()
        ]
        diagnostic_id = await self._persist_submission(
            db=db, request=request, objective_scores=objective_scores
        )
        return GradeAssessmentResponse(
            diagnostic_id=diagnostic_id,
            student_id=request.student_id,
            plan_version_id=request.plan_version_id,
            total_correct=total_correct,
            total_items=len(items),
            objective_scores=objective_scores,
        )

    async def _persist_submission(
        self,
        *,
        db: AsyncSession,
        request: GradeAssessmentRequest,
        objective_scores: list[ObjectiveScore],
    ) -> str:
        """Persist the graded result as an objective-indexed ExitTicketSubmission."""
        results: JsonObject = {
            "objectives": [
                {
                    "lesson_objective_id": score.lesson_objective_id,
                    "score": score.correct,
                    "max_score": score.total,
                }
                for score in objective_scores
            ],
            "survey": request.survey or {},
            "source": "graded_exit_ticket",
        }
        diagnostic_id = new_public_id(PublicIdPrefix.DIAGNOSTIC)
        submission = ExitTicketSubmission(
            diagnostic_id=diagnostic_id,
            student_id=request.student_id,
            plan_version_id=request.plan_version_id,
            results_json=results,
            created_at=datetime.now(timezone.utc),
        )
        await self.repository.save_submission(db, submission)
        return diagnostic_id
