"""Atomicity + consistency properties behind the PR-#79 reliability work.

* Onboarding saga compensation removes the half-created user even when the
  out-of-band Casbin revoke fails (compensation must never leave an orphan
  login, and must never mask the original failure).
* The rollback-expiry hazard the synthetic-student batch fix guards against:
  a ``rollback`` expires every ORM object, so a value must be snapshotted to a
  plain Python value *before* the rollback or the next access detonates.
* ``run_with_deadlock_retry`` runs a real self-committing operation end to end
  (the transient-retry logic itself is unit-tested in ``test_db_retry``).
* The unique constraints PR #79 relies on are actually present in the schema —
  a drift guard so a dropped model constraint can't silently disable the races'
  last line of defence.
"""

from __future__ import annotations

import pytest
from sqlalchemy import select, text
from sqlalchemy.exc import MissingGreenlet

from app.db.retry import run_with_deadlock_retry
from app.domains.school.models.structure import School
from app.domains.users.api import routes
from app.domains.users.models import User

pytestmark = pytest.mark.asyncio

# The unique constraints PR #79 added / depends on. If a model loses one of
# these, ``create_all`` stops emitting it and this set stops matching — before
# the missing guard silently lets a race through in production.
_PR79_UNIQUE_CONSTRAINTS = frozenset(
    {
        "uq_classes_school_name",
        "uq_courses_subject_grade",
        "uq_tcs_class_course_term_year",
        "uq_workspace_teacher_tcs",
        "uq_execution_attempt",
        "uq_revision_thread_type_subject",
        "uq_revision_turn_thread_number",
        "uq_evaluation_ratings_packet_rater",
        "uq_evaluation_audit_ratings_item_rater",
        "uq_exit_ticket_submission_student_plan",
    }
)


async def test_onboard_compensation_deletes_user_even_when_revoke_fails(
    session_factory, count_rows, monkeypatch
) -> None:
    # A user committed by an onboard that then failed a later step (rater/learner
    # bind). Compensation must undo it.
    async with session_factory() as seed:
        orphan = User(auth_id="code|ORPHAN", email="orphan@x.test", role="teacher")
        seed.add(orphan)
        await seed.commit()
        orphan_id = orphan.id

    # The Casbin revoke (out-of-band engine) blows up — compensation suppresses
    # it and must STILL delete the user, so no orphaned login survives.
    async def _revoke_explodes(**_kwargs):
        raise RuntimeError("casbin unavailable")

    monkeypatch.setattr(routes, "revoke_role_from_user", _revoke_explodes)

    async with session_factory() as session:
        await routes._compensate_failed_onboard(session, orphan_id, "teacher")

    assert await count_rows(User, id=orphan_id) == 0


async def test_onboard_compensation_survives_rollback_expiry(
    session_factory, count_rows, monkeypatch
) -> None:
    # The #5 race: a concurrent onboard's student-bind / rater-name step fails and rolls
    # back, which EXPIRES the ORM ``user``. Compensation then runs — it must use the
    # snapshotted id/role (plain values), never the expired object, or it 500s with
    # MissingGreenlet AND skips the delete, orphaning a fully-granted login with no profile.

    # Stub the out-of-band Casbin revoke: this test asserts the DELETE works post-rollback,
    # and calling the real enforcer would init its async engine on this test's loop and
    # leak it into later tests (cross-loop AsyncSession.close errors).
    async def _revoke_noop(**_kwargs):
        return None

    monkeypatch.setattr(routes, "revoke_role_from_user", _revoke_noop)

    async with session_factory() as seed:
        orphan = User(auth_id="code|ROLLBACK-ORPHAN", email="rollback@x.test", role="rater")
        seed.add(orphan)
        await seed.commit()
        orphan_id = orphan.id

    async with session_factory() as session:
        # Put the user in the identity map, then roll back to expire it — exactly the
        # session state compensation is invoked from in the onboarding route.
        loaded = await session.get(User, orphan_id)
        assert loaded is not None
        await session.rollback()
        # The plain-value signature means compensation never touches the expired object.
        await routes._compensate_failed_onboard(session, orphan_id, "rater")

    assert await count_rows(User, id=orphan_id) == 0


async def test_rollback_expires_orm_but_snapshot_survives(session_factory) -> None:
    async with session_factory() as seed:
        seed.add(School(name="Snap High", code="SNAP"))
        await seed.commit()

    async with session_factory() as session:
        # Load the row via a query (this is what synthetic_student does up front);
        # the SELECT opens a transaction and puts the object in the identity map.
        school = (await session.execute(select(School).where(School.code == "SNAP"))).scalar_one()

        # The fix's pattern: capture plain values BEFORE the rollback.
        snapshot_code = school.code

        # A per-item failure rolls back — which expires EVERY ORM object loaded in
        # the session (rollback expiry isn't governed by expire_on_commit).
        await session.rollback()

        # The snapshot is a plain str — still usable, no DB access.
        assert snapshot_code == "SNAP"

        # Touching an expired ORM attribute triggers a lazy refresh = async I/O
        # under a sync attribute access = MissingGreenlet. This is exactly what
        # detonated the synthetic-student batch before it snapshotted up front.
        with pytest.raises(MissingGreenlet):
            _ = school.name


async def test_deadlock_retry_runs_a_real_operation(session_factory, count_rows) -> None:
    async with session_factory() as session:

        async def operation() -> str:
            session.add(School(name="Retry High", code="RETRY"))
            await session.commit()
            return "ok"

        result = await run_with_deadlock_retry(session, operation)
        assert result == "ok"

    assert await count_rows(School, code="RETRY") == 1


async def test_pr79_unique_constraints_present_in_schema(session_factory) -> None:
    async with session_factory() as session:
        rows = (
            (
                await session.execute(
                    text(
                        "SELECT DISTINCT constraint_name "
                        "FROM information_schema.table_constraints "
                        "WHERE table_schema = DATABASE() AND constraint_type = 'UNIQUE'"
                    )
                )
            )
            .scalars()
            .all()
        )

    missing = _PR79_UNIQUE_CONSTRAINTS - set(rows)
    assert not missing, f"unique constraints missing from the schema: {sorted(missing)}"
