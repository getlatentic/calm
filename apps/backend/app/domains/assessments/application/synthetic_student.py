"""Synthetic LLM students that answer a lesson's exit diagnostic from a profile.

Shared core for the CLI script and the browser-triggered Celery task: picks N class
learners without a submission, gives each an ability profile, and has a DSPy "student"
answer every MCQ without seeing the key. Server-style grading then yields real
StudentItemResponses + an objective-indexed ExitTicketSubmission (learner-state
evidence for H2). Clearly synthetic — the profile drives correctness.
"""

from __future__ import annotations

import dspy
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.assessments.application.scoring import score_objective_diagnostic
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.models.student_item_response import StudentItemResponse
from app.domains.assessments.schemas import ExitAssessmentItemResponse
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.learners.models.learner import LearnerProfile
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

PROFILES: list[str] = [
    "a strong, confident student who reasons carefully and is usually correct",
    "an average student who gets most items right but slips on the trickier ones",
    "a struggling student who often picks a plausible-looking wrong option",
    "a student with a specific misconception who confuses related ideas (e.g. LCM vs HCF)",
]


class StudentAnswer(dspy.Signature):
    """Answer a multiple-choice question AS the described student (you do NOT know the
    key). Reason in character, then output only the single option letter you'd pick."""

    profile: str = dspy.InputField(desc="the student's ability and tendencies")
    question: str = dspy.InputField(desc="the stem followed by options A-D")
    option_letter: str = dspy.OutputField(desc="the chosen option key, e.g. A")


def _question_text(item: ExitTicketItem) -> str:
    options = item.options if isinstance(item.options, dict) else {}
    lines = [str(item.stem)]
    for key in sorted(options):
        lines.append(f"{key}. {options[key]}")
    return "\n".join(lines)


def _clean_letter(raw: str, options: object) -> str:
    keys = sorted(options) if isinstance(options, dict) else []
    for ch in (raw or "").strip().upper():
        if ch in keys:
            return ch
    return keys[0] if keys else "A"


async def answer_diagnostic(
    db: AsyncSession,
    *,
    plan_version_id: str,
    n_students: int = 4,
    class_id: str | None = None,
) -> JsonObject:
    """Have N synthetic students answer the lesson's diagnostic; persist their results."""
    student = dspy.ChainOfThought(StudentAnswer)
    lm = dspy.LM(model=CONFIG.dspy_model)

    items = (
        await db.execute(
            select(ExitTicketItem)
            .where(ExitTicketItem.plan_version_id == plan_version_id)
            .where(ExitTicketItem.lesson_objective_id.isnot(None))
        )
    ).scalars().all()
    if not items:
        return {"created": 0, "students": [], "note": "no diagnostic items"}

    answered = set(
        (
            await db.execute(
                select(ExitTicketSubmission.student_id).where(
                    ExitTicketSubmission.plan_version_id == plan_version_id
                )
            )
        ).scalars().all()
    )
    query = select(LearnerProfile)
    if class_id:
        query = query.where(LearnerProfile.class_id == class_id)
    candidates = [
        learner
        for learner in (await db.execute(query.order_by(func.random()))).scalars().all()
        if learner.student_id not in answered
    ][:n_students]

    summary: list[JsonObject] = []
    for index, learner in enumerate(candidates):
        profile = PROFILES[index % len(PROFILES)]
        responses: list[ExitAssessmentItemResponse] = []
        for item in items:
            options = item.options if isinstance(item.options, dict) else {}
            with dspy.settings.context(lm=lm):
                out = student(profile=profile, question=_question_text(item))
            choice = _clean_letter(out.option_letter, options)
            is_correct = choice == item.correct_option
            misconception = None
            if not is_correct and isinstance(item.option_misconceptions, dict):
                misconception = item.option_misconceptions.get(choice)
            responses.append(
                ExitAssessmentItemResponse(
                    lesson_objective_id=item.lesson_objective_id,
                    item_id=str(item.id),
                    is_correct=is_correct,
                    misconception_code=misconception,
                )
            )
            db.add(
                StudentItemResponse(
                    item_id=item.id,
                    student_id=learner.student_id,
                    choice=choice,
                    is_correct=is_correct,
                    score=1.0 if is_correct else 0.0,
                )
            )
        db.add(
            ExitTicketSubmission(
                diagnostic_id=new_public_id(PublicIdPrefix.DIAGNOSTIC),
                student_id=learner.student_id,
                plan_version_id=plan_version_id,
                results_json=score_objective_diagnostic(responses, survey=[]),
                created_at=utc_now(),
            )
        )
        summary.append(
            {
                "student_id": learner.student_id,
                "correct": sum(1 for r in responses if r.is_correct),
                "total": len(responses),
                "profile": profile,
            }
        )
    await db.commit()
    return {"created": len(summary), "students": summary}
