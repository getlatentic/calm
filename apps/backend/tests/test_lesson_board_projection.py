"""The lesson board as projected from plan versions, drafts and saved content: no database."""

from __future__ import annotations

from datetime import UTC, datetime

from calm.json_types import JsonObject, JsonValue
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.plugins.content_types import Audience, ContentTypeDefinition, Engine

from app.domains.artefacts.types.lesson_plan.domain.current_version import VersionStanding
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.content_engine.application.lesson_board.board import project_board
from app.domains.content_engine.application.lesson_board.cells import cell_text
from app.domains.content_engine.application.lesson_board.plan import PlanVersionRecord
from app.domains.content_engine.application.lesson_board.rows import (
    CellState,
    DraftRecord,
    SavedMaterial,
)
from app.domains.content_engine.application.lesson_board.text import plain, trimmed


def _type(slug: str, kind: str, label: str, *, from_plan: bool = True) -> ContentTypeDefinition:
    return ContentTypeDefinition(
        slug=slug,
        kind=kind,
        label=label,
        audience=Audience.TEACHER,
        engine=Engine.MCP,
        made_from_a_plan_version=from_plan,
        position=1,
    )


TYPES = [
    _type("worked-examples", "worked_examples", "Worked examples"),
    _type("slide-deck", "slide_deck", "Slides"),
    _type("lesson-plan", "lesson_plan", "Lesson plan", from_plan=False),
    _type("lesson-note", "lesson_note", "Lesson note"),
    _type("exit-slip", "exit_slip", "Exit slip"),
]


def _step(step_id: str, content: str, minutes: int | None = 10) -> JsonObject:
    return {
        "step_id": step_id,
        "step_kind": "core",
        "title": f"Step {step_id}",
        "content": content,
        "estimated_minutes": minutes,
        "activities": [{"who": "teacher", "what": f"Teach {step_id}"}],
    }


def _version(
    version_id: str, status: PlanVersionStatus, day: int, steps: list[JsonObject]
) -> PlanVersionRecord:
    objective: JsonObject = {"lesson_objective_id": "lo1", "objective_text": "Order fractions"}
    body: JsonObject = {"lesson_plan_objectives": [objective], "steps": list[JsonValue](steps)}
    approved = (
        datetime(2026, 12, day, 9, tzinfo=UTC) if status is PlanVersionStatus.APPROVED else None
    )
    return PlanVersionRecord(
        VersionStanding(version_id, status, approved, datetime(2026, 12, day, tzinfo=UTC)),
        "Ordering fractions",
        SessionPlanView.model_validate(body),
    )


STEPS = [_step("intro", "Recall the **LCD** of $2$ and $3$."), _step("core", "Order by LCD.")]
V1 = _version("V1", PlanVersionStatus.APPROVED, 1, STEPS)
#: The chats with a turn running: the one every draft here was opened in.
WRITING = frozenset({"CHAT-1"})


def _draft(
    draft_id: str,
    type_slug: str,
    parts: JsonObject,
    *,
    status: str = "submitted",
    version: str = "V1",
    saved_as: str | None = None,
    hour: int = 1,
    units: list[str] | None = None,
) -> DraftRecord:
    kind = next(t.kind for t in TYPES if t.slug == type_slug)
    return DraftRecord(
        draft_id=draft_id,
        type=type_slug,
        kind=kind,
        status=status,
        plan_version_id=version,
        units=[{"unit": "plan_step", "unit_id": u, "label": u} for u in units or ["intro", "core"]],
        parts=parts,
        saved_as=saved_as,
        created_at=datetime(2026, 12, 2, hour, tzinfo=UTC),
        made_in="CHAT-1",
    )


NOTE_PART: JsonObject = {
    "on_the_board": "LCD = LCM of denominators; $\\frac{1}{2}=\\frac{2}{4}$.",
    "teaching_points": ["Recall that the $\\mathrm{LCD}$ of 2 and 3 is 6.", "Second point."],
}
SLIDES_PART: JsonObject = {
    "slides": [
        {"title": "Recall LCD", "points": [], "speaker_notes": ""},
        {"title": "Objective", "points": [], "speaker_notes": ""},
        {"title": "Equivalent fractions", "points": [], "speaker_notes": ""},
    ]
}


def test_text_reads_latex_and_markdown_as_plain_words() -> None:
    assert plain("Compare $\\frac{2}{3}$ and $\\dfrac{3}{4}$") == "Compare 2/3 and 3/4"
    assert plain("$\\mathrm{LCD}(3,4)=12$, $3 \\times 4$") == "LCD(3,4)=12, 3 × 4"
    assert plain("**Bold** and `code`\n\n# Heading") == "Bold and code Heading"
    assert trimmed("one two three four", 12) == "one two…"
    assert len(trimmed("x" * 200, 120)) == 120


def test_a_cell_reads_each_kind_its_own_way_and_any_other_kind_alike() -> None:
    note = cell_text("lesson_note", NOTE_PART)
    slides = cell_text("slide_deck", SLIDES_PART)
    other = cell_text("exit_slip", {"q": {"text": "What is 1/2 + 1/4?"}, "a": "3/4", "b": "x"})

    assert (note.title, note.count) == (None, None)
    assert note.lines == [
        "LCD = LCM of denominators; 1/2=2/4.",
        "Recall that the LCD of 2 and 3 is 6.",
    ]
    assert (slides.title, slides.lines, slides.count) == (
        "Recall LCD",
        ["Objective", "Equivalent fractions"],
        3,
    )
    assert other.lines == ["What is 1/2 + 1/4?", "3/4"]


def test_a_lesson_with_no_live_plan_has_an_empty_board() -> None:
    rejected = _version("V0", PlanVersionStatus.REJECTED, 1, STEPS)
    board = project_board(
        [rejected],
        [_draft("D1", "lesson-note", {}, version="V0")],
        {},
        TYPES,
        working_chats=WRITING,
    )
    assert (board.plan, board.changed_steps, board.rows) == (None, [], [])


def test_the_plan_is_its_newest_approved_version_with_a_short_line_per_step() -> None:
    newer_draft = _version("V2", PlanVersionStatus.DRAFT, 5, STEPS)
    board = project_board([V1, newer_draft], [], {}, TYPES, working_chats=WRITING)

    assert board.plan is not None
    assert (board.plan.version_id, board.plan.status, board.plan.minutes) == ("V1", "approved", 20)
    assert (board.plan.title, board.plan.objective) == ("Ordering fractions", "Order fractions")
    intro = board.plan.steps[0]
    assert (intro.step_id, intro.kind, intro.summary) == (
        "intro",
        "core",
        "Recall the LCD of 2 and 3.",
    )
    assert intro.detail == "Recall the LCD of 2 and 3."
    assert board.rows == []


def test_a_draft_plan_is_the_plan_while_none_is_approved_and_unknown_minutes_add_to_none() -> None:
    only = _version(
        "V1", PlanVersionStatus.DRAFT, 1, [_step("intro", "", None), _step("core", "x")]
    )
    board = project_board([only], [], {}, TYPES, working_chats=WRITING)
    assert board.plan is not None
    assert (board.plan.status, board.plan.minutes) == ("draft", None)
    assert board.plan.steps[0].summary == "Teach intro"


def test_rows_come_note_first_then_slides_then_by_label_each_with_its_cells() -> None:
    drafts = [
        _draft("D-EX", "exit-slip", {"intro": {"q": "Why?"}}, saved_as="AT-EX"),
        _draft("D-SL", "slide-deck", {"intro": SLIDES_PART, "core": SLIDES_PART}, saved_as="AT-SL"),
        _draft("D-NOTE", "lesson-note", {"intro": NOTE_PART}, status="open"),
    ]
    saved = {
        "AT-EX": SavedMaterial("AT-EX", 1, rejected=False),
        "AT-SL": SavedMaterial("AT-SL", 3, rejected=False),
    }
    board = project_board([V1], drafts, saved, TYPES, working_chats=WRITING)

    assert [row.type for row in board.rows] == ["lesson-note", "slide-deck", "exit-slip"]
    note, slides, exit_slip = board.rows
    assert (note.content_id, note.version, note.writing, note.count) == (None, None, True, "1 step")
    assert note.cells["intro"].state is CellState.DONE
    assert (note.cells["core"].state, note.cells["core"].lines) == (CellState.WRITING, [])
    assert (slides.content_id, slides.version, slides.writing) == ("AT-SL", 3, False)
    assert (slides.count, slides.made_from, slides.label) == ("6 slides", "V1", "Slides")
    assert slides.cells["core"].title == "Recall LCD"
    assert list(exit_slip.cells) == ["intro"], "a submitted draft shows no cell for a missing part"


def test_an_open_draft_writes_its_first_missing_part_and_waits_on_the_rest() -> None:
    open_draft = _draft("D1", "lesson-note", {}, status="open", units=["intro", "core", "lo1"])
    board = project_board([V1], [open_draft], {}, TYPES, working_chats=WRITING)
    cells = board.rows[0].cells
    assert {key: cell.state for key, cell in cells.items()} == {
        "intro": CellState.WRITING,
        "core": CellState.WAITING,
        "lesson": CellState.WAITING,
    }
    assert board.rows[0].count is None


def test_an_open_draft_whose_chat_stopped_shows_only_what_it_wrote() -> None:
    stopped = _draft("D1", "lesson-note", {"intro": NOTE_PART}, status="open")
    row = project_board([V1], [stopped], {}, TYPES, working_chats=frozenset()).rows[0]
    assert row.writing is False
    assert list(row.cells) == ["intro"], "no part is shown as being written when no turn writes it"


def test_a_row_shows_its_newest_draft_and_names_the_material_saved_before_it() -> None:
    drafts = [
        _draft("D-OLD", "slide-deck", {"intro": SLIDES_PART}, saved_as="AT-SL", hour=1),
        _draft("D-NEW", "slide-deck", {}, status="open", hour=2),
    ]
    saved = {"AT-SL": SavedMaterial("AT-SL", 2, rejected=False)}
    row = project_board([V1], drafts, saved, TYPES, working_chats=WRITING).rows[0]
    assert (row.content_id, row.version, row.writing) == ("AT-SL", 2, True)
    assert row.cells["intro"].state is CellState.WRITING


def test_a_rejected_material_is_not_shown() -> None:
    drafts = [_draft("D1", "slide-deck", {"intro": SLIDES_PART}, saved_as="AT-SL")]
    saved = {"AT-SL": SavedMaterial("AT-SL", 1, rejected=True)}
    assert project_board([V1], drafts, saved, TYPES, working_chats=WRITING).rows == []


def test_a_material_made_from_an_earlier_version_names_the_steps_that_changed() -> None:
    v2_steps = [STEPS[0], _step("core", "Order by LCD, then compare."), _step("new", "Practise.")]
    v2 = _version("V2", PlanVersionStatus.APPROVED, 4, v2_steps)
    drafts = [_draft("D1", "slide-deck", {"intro": SLIDES_PART}, saved_as="AT-SL")]
    saved = {"AT-SL": SavedMaterial("AT-SL", 1, rejected=False)}
    board = project_board([V1, v2], drafts, saved, TYPES, working_chats=WRITING)

    assert board.changed_steps == ["core", "new"]
    assert board.rows[0].made_from == "V1"


def test_a_rewrite_under_the_current_version_clears_what_the_plan_change_marked() -> None:
    v2_steps = [STEPS[0], _step("core", "Order by LCD, then compare."), _step("new", "Practise.")]
    v2 = _version("V2", PlanVersionStatus.APPROVED, 4, v2_steps)
    drafts = [
        _draft("D1", "slide-deck", {"intro": SLIDES_PART}, saved_as="AT-SL", hour=1),
        _draft("D2", "slide-deck", {"intro": SLIDES_PART}, saved_as="AT-SL", hour=2, version="V2"),
    ]
    saved = {"AT-SL": SavedMaterial("AT-SL", 2, rejected=False)}

    board = project_board([V1, v2], drafts, saved, TYPES, working_chats=WRITING)

    assert board.changed_steps == []
    assert (board.rows[0].made_from, board.rows[0].version) == ("V2", 2)


def test_a_draft_on_a_newer_version_than_the_current_one_is_not_shown() -> None:
    newer = _version("V2", PlanVersionStatus.DRAFT, 6, STEPS)
    drafts = [_draft("D1", "slide-deck", {}, status="open", version="V2")]
    board = project_board([V1, newer], drafts, {}, TYPES, working_chats=WRITING)
    assert board.rows == [] and board.changed_steps == []
