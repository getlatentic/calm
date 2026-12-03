"""The records self-study operations take and give: plain values any transport can use."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from calm.json_types import JsonObject


@dataclass(frozen=True)
class Topic:
    """A lesson a guest may study: in the published study, with an approved plan."""

    plan_version_id: str
    title: str
    topic: str | None
    subject: str | None
    grade: str | None
    term: str | None
    week: int | None


@dataclass(frozen=True)
class SessionRecord:
    """A guest's session on a lesson, as stored."""

    session_id: str
    guest_id: str
    plan_version_id: str
    title: str
    status: str
    sections_total: int | None
    manifest: JsonObject | None
    sections_read: int
    failure: str | None
    created_at: datetime


@dataclass(frozen=True)
class SessionView:
    """A session as the reader shows it: the note once it is there."""

    session_id: str
    plan_version_id: str
    title: str
    status: str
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
    status: str
    sections_read: int
    sections_total: int | None
    questions_asked: int
    created_at: datetime


@dataclass(frozen=True)
class TutorReply:
    answer: str
    refused: bool
