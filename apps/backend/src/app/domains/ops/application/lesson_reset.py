"""Clear everything made for one lesson, so it can be started again from its empty state.

The lesson itself, its place in the scheme of work and the class's learners stay. What goes is what
was made for it: its plans and their objectives, every material and draft made from them, the
learners' results and notes, and any evaluation marks copied onto it. The rows are found through
the lesson's plan versions and then through every foreign key that points at them, so a table
added later is cleared with the rest.

A lesson the study ran on is refused. The logged model calls of its drafts go with it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import sqlalchemy as sa
from sqlalchemy.engine import Connection

#: Tables that mean the lesson belongs to the study, which this never clears.
_STUDY_TABLES = ("experiments", "study_transcripts")
#: Rows that name a draft by id with no foreign key, so they go before the drafts they name.
_NAMES_A_DRAFT = ("generation_events",)

Condition = sa.ColumnElement[bool]
#: A child table's single-column foreign key: its column, and the parent column it refers to.
Reference = tuple[sa.Column[Any], sa.Column[Any]]


@dataclass(frozen=True)
class ResetPlan:
    """What would be cleared, and why it may not be."""

    counts: dict[str, int]
    blocked: list[str] = field(default_factory=list)

    @property
    def total(self) -> int:
        return sum(self.counts.values())


def _schema(conn: Connection) -> sa.MetaData:
    schema = sa.MetaData()
    schema.reflect(bind=conn)
    return schema


def _references(schema: sa.MetaData) -> dict[str, list[Reference]]:
    found: dict[str, list[Reference]] = {name: [] for name in schema.tables}
    for table in schema.tables.values():
        for key in table.foreign_key_constraints:
            if len(key.elements) != 1:
                continue
            element = key.elements[0]
            if element.column.table is not table:
                found[table.name].append((element.parent, element.column))
    return found


def _rows_of(column: sa.Column[Any], where: Condition, alias: str) -> sa.Select[Any]:
    """``column`` of the matching rows, read through a derived table.

    MySQL refuses a subquery on the table a DELETE removes from, unless it is materialised.
    """
    rows = sa.select(column).where(where).subquery(alias)
    return sa.select(rows.c[column.name])


def _own_rows(schema: sa.MetaData, lesson: str) -> dict[str, Condition]:
    """The lesson's rows that are found without following a foreign key."""
    plans, versions = schema.tables["lesson_plans"], schema.tables["plan_versions"]
    plan_ids = sa.select(plans.c.plan_id).where(plans.c.lesson_period_id == lesson)
    version_ids = sa.select(versions.c.version_id).where(versions.c.plan_id.in_(plan_ids))
    found: dict[str, Condition] = {
        "lesson_plans": plans.c.lesson_period_id == lesson,
        "plan_versions": versions.c.plan_id.in_(plan_ids),
    }
    for name, table in schema.tables.items():
        if "plan_version_id" in table.c:
            found[name] = table.c.plan_version_id.in_(version_ids)
    if "generation_events" in schema.tables and "content_drafts" in found:
        drafts = schema.tables["content_drafts"]
        found["generation_events"] = schema.tables["generation_events"].c.correlation_id.in_(
            _rows_of(drafts.c.draft_id, found["content_drafts"], "drafts")
        )
    return found


def _conditions(conn: Connection, lesson: str) -> dict[str, tuple[sa.Table, Condition]]:
    """For each table, the table and the condition that selects the lesson's rows in it."""
    schema = _schema(conn)
    own, references = _own_rows(schema, lesson), _references(schema)
    found: dict[str, Condition] = {}

    def condition(name: str, visiting: frozenset[str]) -> Condition | None:
        if name in found:
            return found[name]
        parts = [own[name]] if name in own else []
        for column, referred in references[name]:
            parent = referred.table.name
            if parent in visiting:
                continue
            parent_rows = condition(parent, visiting | {name})
            if parent_rows is not None:
                parts.append(column.in_(_rows_of(referred, parent_rows, "parents")))
        if not parts:
            return None
        found[name] = sa.or_(*parts)
        return found[name]

    for name in schema.tables:
        condition(name, frozenset({name}))
    return {name: (schema.tables[name], rows) for name, rows in found.items()}


def _count(conn: Connection, table: sa.Table, where: Condition) -> int:
    query = sa.select(sa.func.count()).select_from(table).where(where)
    return int(conn.execute(query).scalar_one())


def plan_reset(conn: Connection, lesson_period_id: str) -> ResetPlan:
    """What clearing the lesson would remove; the lesson id is given as the database spells it."""
    where = _conditions(conn, lesson_period_id)
    counts = {name: n for name, (t, c) in where.items() if (n := _count(conn, t, c))}
    blocked: list[str] = [
        f"the study ran on this lesson ({table})" for table in _STUDY_TABLES if counts.get(table)
    ]
    return ResetPlan(counts, blocked)


def _children_first(conn: Connection, tables: list[str]) -> list[str]:
    """The tables ordered so that one holding a foreign key into another goes before it."""
    inspector = sa.inspect(conn)
    pending = set(tables)
    pointing: dict[str, set[str]] = {
        table: {
            key["referred_table"]
            for key in inspector.get_foreign_keys(table)
            if key["referred_table"] in pending and key["referred_table"] != table
        }
        for table in tables
    }
    ordered: list[str] = []
    while pending:
        free = [
            t for t in pending if not any(t in pointing[other] for other in pending if other != t)
        ]
        batch = sorted(free) or sorted(pending)
        ordered.extend(batch)
        pending -= set(batch)
    return ordered


def reset_lesson(conn: Connection, lesson_period_id: str) -> dict[str, int]:
    """Clear the lesson's made data and return how many rows went from each table."""
    plan = plan_reset(conn, lesson_period_id)
    if plan.blocked:
        raise ValueError("; ".join(plan.blocked))
    where = _conditions(conn, lesson_period_id)
    removed: dict[str, int] = {}
    conn.execute(sa.text("SET FOREIGN_KEY_CHECKS=0"))
    try:
        tables = _children_first(conn, [t for t in plan.counts if t in where])
        tables.sort(key=lambda table: table not in _NAMES_A_DRAFT)
        for table in tables:
            target, condition = where[table]
            removed[table] = conn.execute(sa.delete(target).where(condition)).rowcount
    finally:
        conn.execute(sa.text("SET FOREIGN_KEY_CHECKS=1"))
    return removed
