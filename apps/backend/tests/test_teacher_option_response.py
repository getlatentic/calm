"""The setup catalog lists teachers by name and email; nothing in it can sign anyone in."""

from __future__ import annotations

import uuid

from app.domains.school.application.responses import teacher_option_response
from app.domains.users.models import User


def test_a_teacher_option_carries_no_login_id() -> None:
    teacher = User(
        id=uuid.uuid4(),
        auth_id="code|a-secret",
        email="t@example.org",
        full_name="T",
        role="teacher",
    )

    option = teacher_option_response(teacher).model_dump(mode="json")

    assert set(option) == {"id", "full_name", "email"}
    assert "a-secret" not in str(option)
