"""The records self-study operations take and give: plain values any transport can use."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from calm.json_types import JsonObject


@dataclass(frozen=True)
class Topic:
    """A lesson a guest may study: published, approved, and with a class test to check from."""

    plan_version_id: str
    title: str
    topic: str | None
    subject: str | None
    grade: str | None
    term: str | None
    week: int | None
    quick_check_length: int


@dataclass(frozen=True)
class OfferedLesson:
    """A published, approved lesson with an approved class note, and the questions it has."""

    topic: Topic
    items: list[ClassTestItem]
    open_questions: list[OpenQuestion]


@dataclass(frozen=True)
class CheckQuestion:
    """A quick-check question as the learner sees it: options to pick, or an answer to mark by."""

    item_id: str
    kind: str
    stem: str
    options: dict[str, str] | None
    #: The model answer of a self-marked question, shown once the learner has had a go.
    answer: str | None


@dataclass(frozen=True)
class OpenQuestion:
    """A classwork question with its model answer, as the store reads it."""

    item_id: str
    objective_id: str
    objective_order: int
    text: str
    answer: str


@dataclass(frozen=True)
class ClassTestItem:
    """A class-test question as the store reads it, with its answer key."""

    item_id: str
    objective_id: str
    objective_order: int
    stem: str
    options: dict[str, str]
    correct_option: str
    option_misconceptions: dict[str, str]


@dataclass(frozen=True)
class SessionRecord:
    """A guest's session on a lesson, as stored."""

    session_id: str
    guest_id: str
    plan_version_id: str
    title: str
    status: str
    check_kind: str
    item_ids: list[str]
    results: JsonObject | None
    bands: dict[str, str] | None
    questions_correct: int | None
    questions_total: int | None
    sections_total: int | None
    steps: list[JsonObject]
    manifest: JsonObject | None
    sections_read: int
    failure: str | None
    created_at: datetime


@dataclass(frozen=True)
class SessionView:
    """A session as the reader shows it: the quick check while it is open, then the note."""

    session_id: str
    plan_version_id: str
    title: str
    status: str
    questions: list[CheckQuestion]
    questions_correct: int | None
    questions_total: int | None
    overall_band: str | None
    sections_total: int | None
    steps: list[JsonObject]
    sections_read: int
    failure: str | None


@dataclass(frozen=True)
class SessionSummary:
    session_id: str
    title: str
    status: str
    created_at: datetime


@dataclass(frozen=True)
class OverviewRow:
    """One guest session as a teacher sees it: no name, only what was studied and how far."""

    session_id: str
    title: str
    overall_band: str | None
    status: str
    sections_read: int
    sections_total: int | None
    questions_asked: int
    created_at: datetime


@dataclass(frozen=True)
class TutorReply:
    answer: str
    refused: bool
