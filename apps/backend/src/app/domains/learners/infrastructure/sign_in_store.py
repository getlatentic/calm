"""Learners' sign-ins: their logins, password hashes and sessions, in the database."""

from __future__ import annotations

import secrets
import uuid
from datetime import datetime, timedelta

from sqlalchemy import CursorResult, delete, exists, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.learners.application.sign_in_ports import (
    ClassLearner,
    LearnerRecord,
    SignInRecord,
)
from app.domains.learners.models import LearnerProfile, LearnerSignIn
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, SchoolMember, TermClassSubject
from app.domains.school.models.core import GradeLevel
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.application.session_tokens import hash_token
from app.domains.users.models import SignInSession, User
from app.shared.authz import grant_role_to_user
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.teaching_access import still_teaches
from app.shared.time import as_utc

ROLE_STUDENT = "student"
#: Learners have no email; the users table needs one, so each gets an address that cannot
#: receive mail (the .invalid top-level domain is reserved for exactly this).
_NO_MAIL_DOMAIN = "learners.calm.invalid"
#: A learner is in a class, which is taught in the General track until a class says otherwise.
_TRACK = "General"


def _learner(row: LearnerProfile) -> LearnerRecord:
    return LearnerRecord(row.student_id, row.full_name, row.class_id, row.user_id)


def _sign_in(row: LearnerSignIn) -> SignInRecord:
    return SignInRecord(
        row.user_id,
        row.username,
        row.password_hash,
        row.must_change,
        row.failed_attempts,
        as_utc(row.locked_until) if row.locked_until is not None else None,
    )


class SqlAlchemyLearnerSignIns:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def may_manage_class(self, user_id: uuid.UUID, class_id: uuid.UUID) -> bool:
        teaches = exists(
            select(TeacherWorkspace.id)
            .join(TermClassSubject, TermClassSubject.id == TeacherWorkspace.term_class_subject_id)
            .where(
                TeacherWorkspace.teacher_id == user_id,
                TermClassSubject.class_id == class_id,
                still_teaches(),
            )
        )
        owns = exists(
            select(SchoolMember.id)
            .join(Class, Class.school_id == SchoolMember.school_id)
            .where(
                Class.id == class_id,
                SchoolMember.user_id == user_id,
                SchoolMember.role == WorkspaceRole.OWNER,
            )
        )
        return bool(await self._db.scalar(select(teaches | owns)))

    async def class_grade(self, class_id: uuid.UUID) -> str | None:
        grade: str | None = await self._db.scalar(
            select(GradeLevel.name)
            .join(Class, Class.grade_level_id == GradeLevel.id)
            .where(Class.id == class_id)
        )
        return grade

    async def add_learner(
        self, *, class_id: uuid.UUID, full_name: str, grade: str
    ) -> LearnerRecord:
        row = LearnerProfile(
            student_id=new_public_id(PublicIdPrefix.LEARNER),
            full_name=full_name,
            grade=grade,
            track=_TRACK,
            class_id=class_id,
        )
        self._db.add(row)
        await self._db.flush()
        return _learner(row)

    async def learner(self, learner_id: str) -> LearnerRecord | None:
        row = await self._db.scalar(
            select(LearnerProfile).where(LearnerProfile.student_id == learner_id)
        )
        return _learner(row) if row is not None else None

    async def class_learners(self, class_id: uuid.UUID) -> list[ClassLearner]:
        rows = await self._db.execute(
            select(
                LearnerProfile.student_id,
                LearnerProfile.full_name,
                LearnerSignIn.username,
                LearnerSignIn.must_change,
            )
            .outerjoin(LearnerSignIn, LearnerSignIn.user_id == LearnerProfile.user_id)
            .where(LearnerProfile.class_id == class_id)
            .order_by(LearnerProfile.full_name)
        )
        return [ClassLearner(*row) for row in rows.tuples()]

    async def username_taken(self, username: str) -> bool:
        found = await self._db.scalar(
            select(LearnerSignIn.user_id).where(LearnerSignIn.username == username)
        )
        return found is not None

    async def create_sign_in(
        self, *, learner: LearnerRecord, username: str, password_hash: str, now: datetime
    ) -> uuid.UUID:
        user = User(
            auth_id=f"learner|{username}",
            email=f"{username.lower()}@{_NO_MAIL_DOMAIN}",
            full_name=learner.full_name,
            role=ROLE_STUDENT,
        )
        self._db.add(user)
        await self._db.flush()
        self._db.add(
            LearnerSignIn(
                user_id=user.id, username=username, password_hash=password_hash, changed_at=now
            )
        )
        await self._db.execute(
            update(LearnerProfile)
            .where(LearnerProfile.student_id == learner.learner_id)
            .values(user_id=user.id)
        )
        await self._db.flush()
        return user.id

    async def sign_in_of(self, user_id: uuid.UUID) -> SignInRecord | None:
        row = await self._db.get(LearnerSignIn, user_id)
        return _sign_in(row) if row is not None else None

    async def sign_in_by_username(self, username: str) -> SignInRecord | None:
        row = await self._db.scalar(select(LearnerSignIn).where(LearnerSignIn.username == username))
        return _sign_in(row) if row is not None else None

    async def set_password(
        self, user_id: uuid.UUID, *, password_hash: str, must_change: bool, now: datetime
    ) -> None:
        await self._db.execute(
            update(LearnerSignIn)
            .where(LearnerSignIn.user_id == user_id)
            .values(
                password_hash=password_hash,
                must_change=must_change,
                failed_attempts=0,
                locked_until=None,
                changed_at=now,
            )
        )

    async def count_attempt(self, user_id: uuid.UUID, now: datetime) -> int | None:
        counted = await self._db.execute(
            update(LearnerSignIn)
            .where(
                LearnerSignIn.user_id == user_id,
                or_(LearnerSignIn.locked_until.is_(None), LearnerSignIn.locked_until <= now),
            )
            .values(failed_attempts=LearnerSignIn.failed_attempts + 1)
        )
        if isinstance(counted, CursorResult) and counted.rowcount == 0:
            return None
        # The update holds the row until commit, so this reads the count it made.
        attempts: int | None = await self._db.scalar(
            select(LearnerSignIn.failed_attempts).where(LearnerSignIn.user_id == user_id)
        )
        return attempts

    async def lock(self, user_id: uuid.UUID, *, until: datetime) -> None:
        await self._db.execute(
            update(LearnerSignIn)
            .where(LearnerSignIn.user_id == user_id)
            .values(failed_attempts=0, locked_until=until)
        )

    async def clear_attempts(self, user_id: uuid.UUID) -> None:
        await self._db.execute(
            update(LearnerSignIn)
            .where(LearnerSignIn.user_id == user_id)
            .values(failed_attempts=0, locked_until=None)
        )

    async def end_sessions(self, user_id: uuid.UUID, *, keeping: str | None = None) -> None:
        ended = delete(SignInSession).where(SignInSession.user_id == user_id)
        if keeping is not None:
            ended = ended.where(SignInSession.token_hash != keeping)
        await self._db.execute(ended)

    async def open_session(self, user_id: uuid.UUID, now: datetime) -> str:
        token = secrets.token_urlsafe(32)
        self._db.add(
            SignInSession(
                user_id=user_id,
                token_hash=hash_token(token),
                created_at=now,
                expires_at=now + timedelta(days=CONFIG.sign_in.session_days),
            )
        )
        await self._db.flush()
        return token

    async def grant_student_role(self, user_id: uuid.UUID) -> None:
        await grant_role_to_user(user_id=user_id, user_role=ROLE_STUDENT)

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
