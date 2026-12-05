"""Lists served a page at a time: the request, the page sent back, and the query that cuts it."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Generic, TypeVar

from fastapi import Query
from pydantic import BaseModel
from sqlalchemy import Row as SqlRow
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

Item = TypeVar("Item")

MAX_PAGE_SIZE = 100


@dataclass(frozen=True)
class PageRequest:
    """Which page the client wants, counted from 1, and how many rows a page holds."""

    page: int = 1
    page_size: int = 25

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


FIRST_PAGE = PageRequest()


def page_request(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=MAX_PAGE_SIZE),
) -> PageRequest:
    """The ``?page=&page_size=`` of a list route, bounded so no request reads a whole table."""
    return PageRequest(page=page, page_size=page_size)


class Page(BaseModel, Generic[Item]):
    """One page of a list and the size of the whole list."""

    items: list[Item]
    total: int
    page: int
    page_size: int

    @classmethod
    def of(cls, items: list[Item], total: int, request: PageRequest) -> Page[Item]:
        return cls(items=items, total=total, page=request.page, page_size=request.page_size)


async def fetch_page(
    db: AsyncSession, statement: Select[Any], request: PageRequest
) -> tuple[Sequence[SqlRow[Any]], int]:
    """The rows of one page of an ordered ``statement``, and how many rows it has in all."""
    counted = statement.order_by(None).subquery()
    total = await db.scalar(select(func.count()).select_from(counted)) or 0
    rows = (await db.execute(statement.offset(request.offset).limit(request.page_size))).all()
    return rows, int(total)
