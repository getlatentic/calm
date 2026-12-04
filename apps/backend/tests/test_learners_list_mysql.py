"""Regression: GET /learners?class_id=<uuid> is MySQL-safe.

``LearnerProfile.class_id`` is a UUID column (CHAR(32) on MySQL). The list filter
received ``class_id`` straight from the query string as a ``str`` and bound it to
that column, which on MySQL raised ``'str' object has no attribute 'hex'`` (the
same class as the synthetic-student bug; Postgres' driver had coerced it). The
create/update paths coerced via ``_optional_uuid`` but this list path was missed.
These pin the fix against the MySQL test DB.
"""

from __future__ import annotations

import uuid

import pytest

from app.domains.learners.application import (
    LearnerApplicationError,
    LearnerApplicationService,
)
from app.shared.paging import PageRequest

pytestmark = pytest.mark.asyncio


async def test_list_learners_accepts_str_class_id(db) -> None:
    # str class_id (as the query param delivers it) must bind to the UUID column
    # without the MySQL '.hex' crash; no learner matches → empty result.
    rows, total = await LearnerApplicationService().list_learners(
        db=db,
        grade=None,
        track=None,
        class_id=str(uuid.uuid4()),
        field_of_study=None,
        member_of=None,
        request=PageRequest(page=1, page_size=10),
    )
    assert total == 0
    assert rows == []


async def test_list_learners_rejects_malformed_class_id(db) -> None:
    # A malformed class_id is a clean 422, not an unhandled 500.
    with pytest.raises(LearnerApplicationError) as info:
        await LearnerApplicationService().list_learners(
            db=db,
            grade=None,
            track=None,
            class_id="not-a-uuid",
            field_of_study=None,
            member_of=None,
            request=PageRequest(page=1, page_size=10),
        )
    assert info.value.status_code == 422


async def test_each_learner_comes_with_the_student_id_they_sign_in_with(db) -> None:
    from app.domains.learners.models import LearnerProfile, LearnerSignIn
    from app.domains.users.models import User
    from app.shared.time import utc_now

    user = User(
        auth_id="learner|OBI-0838",
        email="obi-0838@x.invalid",
        full_name="Chika Obi",
        role="student",
    )
    db.add(user)
    await db.flush()
    db.add(
        LearnerSignIn(user_id=user.id, username="OBI-0838", password_hash="x", changed_at=utc_now())
    )
    db.add_all(
        [
            LearnerProfile(
                student_id="ST-SIGNS-IN",
                full_name="Chika Obi",
                grade="JSS1",
                track="General",
                user_id=user.id,
            ),
            LearnerProfile(
                student_id="ST-STUDY-99", full_name="Study learner", grade="JSS1", track="General"
            ),
        ]
    )
    await db.commit()

    rows, _total = await LearnerApplicationService().list_learners(
        db=db,
        grade=None,
        track=None,
        class_id=None,
        field_of_study=None,
        member_of=None,
        request=PageRequest(page=1, page_size=10),
    )

    assert {learner.student_id: sign_in_id for learner, _class, sign_in_id in rows} == {
        "ST-SIGNS-IN": "OBI-0838",
        "ST-STUDY-99": None,
    }
