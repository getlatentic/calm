"""The note writer sees the plan's own questions, and a note never shows a written-out newline."""

from __future__ import annotations

from app.domains.artefacts.lesson_note.application.draft import note_inputs
from app.domains.artefacts.lesson_note.domain.note import NoteStepDraft, with_line_breaks
from app.shared.session_plan_view import SessionPlanView


def test_each_step_is_written_with_the_questions_the_plan_sets_in_it() -> None:
    plan = SessionPlanView.model_validate(
        {
            "lesson_plan_objectives": [],
            "steps": [
                {
                    "step_id": "evaluation",
                    "step_kind": "evaluation",
                    "title": "Evaluation",
                    "content": "Check mastery.",
                    "blocks": [
                        {
                            "id": "q1",
                            "type": "practice",
                            "question": "Convert 22/5.",
                            "answer": "4 2/5",
                        },
                        {"id": "e1", "type": "explanation", "content": "Not a question."},
                    ],
                }
            ],
        }
    )

    _, (step,) = note_inputs(plan)

    assert [(q.question, q.expected_answer) for q in step.questions] == [("Convert 22/5.", "4 2/5")]


def test_a_written_out_newline_breaks_the_line_outside_maths_only() -> None:
    assert (
        with_line_breaks(r"one.\n2. two $x \neq y$ $$\nu$$") == "one.\n2. two $x \\neq y$ $$\\nu$$"
    )


def test_a_drafted_note_renders_without_written_out_newlines() -> None:
    draft = NoteStepDraft(
        title="Convert",
        teaching_points=["Divide."],
        board_summary=r"1. Divide.\n2. Keep the remainder.",
    )

    assert "1. Divide.\n2. Keep the remainder." in draft.as_markdown()


def test_a_command_outside_unpaired_delimiters_is_kept() -> None:
    written = r"$$ \require{enclose} $$ \begin{array}{r} 4\newline 7 \end{array} $$"

    assert with_line_breaks(written) == written
