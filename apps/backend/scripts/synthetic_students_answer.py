"""Synthetic LLM students answer a lesson's exit diagnostic (from an ability profile).

Research-ops tool: picks N class learners without a submission for the plan, gives
each a profile (strong / average / struggling / misconception-prone), and has a DSPy
"student" answer every MCQ *without seeing the key*. The server-side grading then
produces real StudentItemResponses + an objective-indexed ExitTicketSubmission — i.e.
genuine learner-state evidence, so H2 has varied focal learners without real students.

Clearly synthetic (the profile drives correctness); not a substitute for real learners.

Usage:  uv run python scripts/synthetic_students_answer.py <PLAN_VERSION_ID> [N] [class_id]
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import dspy  # noqa: E402
from sqlalchemy import func, select  # noqa: E402

import app.db.metadata  # noqa: E402,F401  (load ORM models in order — dodges the import cycle)
from app.config import CONFIG  # noqa: E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.assessments.application.scoring import score_objective_diagnostic  # noqa: E402
from app.domains.assessments.models import ExitTicketSubmission  # noqa: E402
from app.domains.assessments.models.student_item_response import StudentItemResponse  # noqa: E402
from app.domains.assessments.schemas import ExitAssessmentItemResponse  # noqa: E402
from app.domains.curriculum.models.exit_tickets import ExitTicketItem  # noqa: E402
from app.domains.learners.models.learner import LearnerProfile  # noqa: E402
from app.shared.ids import PublicIdPrefix, new_public_id  # noqa: E402
from app.shared.time import utc_now  # noqa: E402

# Ability profiles drive how often the synthetic student answers correctly.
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


def question_text(item: ExitTicketItem) -> str:
    """Render an item's stem + options for the student (no correct key revealed)."""
    options = item.options if isinstance(item.options, dict) else {}
    lines = [str(item.stem)]
    for key in sorted(options):
        lines.append(f"{key}. {options[key]}")
    return "\n".join(lines)


def clean_letter(raw: str, options: dict) -> str:
    """Coerce the model's output to a valid option key; default to the first option."""
    keys = sorted(options) if isinstance(options, dict) else []
    for ch in (raw or "").strip().upper():
        if ch in keys:
            return ch
    return keys[0] if keys else "A"


async def main(plan_version_id: str, n_students: int, class_id: str | None) -> None:
    student = dspy.ChainOfThought(StudentAnswer)
    lm = dspy.LM(model=CONFIG.dspy_model)
    async with AsyncSessionLocal() as db:
        items = (
            await db.execute(
                select(ExitTicketItem)
                .where(ExitTicketItem.plan_version_id == plan_version_id)
                .where(ExitTicketItem.lesson_objective_id.isnot(None))
            )
        ).scalars().all()
        if not items:
            print(f"no diagnostic items for {plan_version_id}")
            return

        rated = (
            await db.execute(
                select(ExitTicketSubmission.student_id).where(
                    ExitTicketSubmission.plan_version_id == plan_version_id
                )
            )
        ).scalars().all()
        already = set(rated)

        query = select(LearnerProfile)
        if class_id:
            query = query.where(LearnerProfile.class_id == class_id)
        candidates = [
            learner
            for learner in (await db.execute(query.order_by(func.random()))).scalars().all()
            if learner.student_id not in already
        ][:n_students]
        if not candidates:
            print("no eligible learners (all may already have a submission)")
            return

        created = 0
        for index, learner in enumerate(candidates):
            profile = PROFILES[index % len(PROFILES)]
            responses: list[ExitAssessmentItemResponse] = []
            for item in items:
                options = item.options if isinstance(item.options, dict) else {}
                with dspy.settings.context(lm=lm):
                    out = student(profile=profile, question=question_text(item))
                choice = clean_letter(out.option_letter, options)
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
            results = score_objective_diagnostic(responses, survey=[])
            db.add(
                ExitTicketSubmission(
                    diagnostic_id=new_public_id(PublicIdPrefix.DIAGNOSTIC),
                    student_id=learner.student_id,
                    plan_version_id=plan_version_id,
                    results_json=results,
                    created_at=utc_now(),
                )
            )
            correct = sum(1 for r in responses if r.is_correct)
            created += 1
            print(f"  {learner.student_id}: {correct}/{len(responses)} correct [{profile[:32]}…]")
        await db.commit()
        print(f"done — {created} synthetic students answered the diagnostic ({len(items)} items)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("usage: synthetic_students_answer.py <PLAN_VERSION_ID> [N] [class_id]")
        raise SystemExit(1)
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    cls = sys.argv[3] if len(sys.argv) > 3 else None
    asyncio.run(main(sys.argv[1], count, cls))
