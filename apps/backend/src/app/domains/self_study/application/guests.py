"""Letting an anonymous guest in: a token for their browser, slowed per address."""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.domains.self_study.application.errors import TOO_MANY, SelfStudyError
from app.domains.self_study.domain.rules import GUESTS_PER_ADDRESS, WINDOW, hash_secret


class GuestStore(Protocol):
    async def guests_from_address_since(self, address_hash: str, since: datetime) -> int: ...

    def add_guest(
        self, *, guest_id: str, token_hash: str, address_hash: str, now: datetime
    ) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class AdmitGuestInput:
    address: str
    now: datetime


@dataclass(frozen=True)
class AdmittedGuest:
    #: Shown once: the browser keeps it, the server keeps only its hash.
    token: str


class AdmitGuest:
    def __init__(self, store: GuestStore) -> None:
        self._store = store

    async def __call__(self, request: AdmitGuestInput) -> AdmittedGuest:
        address_hash = hash_secret(request.address)
        recent = await self._store.guests_from_address_since(address_hash, request.now - WINDOW)
        if recent >= GUESTS_PER_ADDRESS:
            raise SelfStudyError(TOO_MANY)
        token = secrets.token_urlsafe(32)
        self._store.add_guest(
            guest_id=uuid.uuid4().hex,
            token_hash=hash_secret(token),
            address_hash=address_hash,
            now=request.now,
        )
        await self._store.commit()
        return AdmittedGuest(token=token)
