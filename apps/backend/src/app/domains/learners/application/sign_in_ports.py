"""What learner sign-in reads and writes, as the port its adapter implements."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True)
class LearnerRecord:
    #: The learner's id in the app's URLs.
    learner_id: str
    full_name: str
    class_id: uuid.UUID | None
    #: The learner's own login, once they have a sign-in.
    user_id: uuid.UUID | None


@dataclass(frozen=True)
class SignInRecord:
    user_id: uuid.UUID
    username: str
    password_hash: str
    must_change: bool
    failed_attempts: int
    locked_until: datetime | None


@dataclass(frozen=True)
class ClassLearner:
    learner_id: str
    full_name: str
    username: str | None
    #: Still on the starting password; none without a sign-in.
    must_change: bool | None


class LearnerRoster(Protocol):
    """The learners of a class, and who may manage them."""

    async def may_manage_class(self, user_id: uuid.UUID, class_id: uuid.UUID) -> bool:
        """The person teaches a subject of the class, or owns the workspace that holds it."""
        ...

    async def class_grade(self, class_id: uuid.UUID) -> str | None:
        """The name of the class's grade; none for a class that does not exist."""
        ...

    async def add_learner(
        self, *, class_id: uuid.UUID, full_name: str, grade: str
    ) -> LearnerRecord: ...

    async def learner(self, learner_id: str) -> LearnerRecord | None: ...

    async def class_learners(self, class_id: uuid.UUID) -> list[ClassLearner]: ...


class SignInAttempts(Protocol):
    """The count of wrong tries on a login, and the lock it leads to."""

    async def count_attempt(self, user_id: uuid.UUID, now: datetime) -> int | None:
        """Count one more try and answer how many there are, this one included.

        The count is one atomic update, so tries at the same moment each get their own number.
        Answers none while the sign-in is locked.
        """
        ...

    async def lock(self, user_id: uuid.UUID, *, until: datetime) -> None:
        """Refuse sign-ins until ``until`` and start the count again."""
        ...

    async def clear_attempts(self, user_id: uuid.UUID) -> None: ...


class SignInStore(SignInAttempts, Protocol):
    """Learners' logins: their student IDs, password hashes and sessions."""

    async def username_taken(self, username: str) -> bool: ...

    async def create_sign_in(
        self, *, learner: LearnerRecord, username: str, password_hash: str, now: datetime
    ) -> uuid.UUID:
        """The learner's own student login and its sign-in; answers the login's id."""
        ...

    async def sign_in_of(self, user_id: uuid.UUID) -> SignInRecord | None: ...

    async def sign_in_by_username(self, username: str) -> SignInRecord | None: ...

    async def set_password(
        self, user_id: uuid.UUID, *, password_hash: str, must_change: bool, now: datetime
    ) -> None:
        """Store a new password; it also clears failed attempts and any lock."""
        ...

    async def end_sessions(self, user_id: uuid.UUID, *, keeping: str | None = None) -> None:
        """End the login's sessions, except the one whose token hash is ``keeping``."""
        ...

    async def open_session(self, user_id: uuid.UUID, now: datetime) -> str:
        """A new session for the login; answers its token, which only the browser keeps."""
        ...

    async def grant_student_role(self, user_id: uuid.UUID) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
