"""The second reader reads a draft's parts together, and reports them in the draft's order."""

from __future__ import annotations

import asyncio

import pytest
from calm.engine.loop import second_reading

pytestmark = pytest.mark.asyncio

STATE = {
    "brief": {},
    "part_schemas": {},
    "units": [{"unit_id": "s1", "unit": "x"}, {"unit_id": "s2", "unit": "x"}],
    "parts": {"s1": {"title": "one"}, "s2": {"title": "two"}},
}


class _Meeting:
    """A reader that answers only once both parts are being read at the same time."""

    def __init__(self) -> None:
        self._started = 0
        self._both = asyncio.Event()

    async def errors(self, brief, unit, part):  # type: ignore[no-untyped-def]
        self._started += 1
        if self._started == 2:
            self._both.set()
        async with asyncio.timeout(2):
            await self._both.wait()
        return [f"fault in {part['title']}"]


async def test_the_parts_are_read_at_the_same_time_and_reported_in_order() -> None:
    found = await second_reading(_Meeting(), STATE, {})
    assert found == ["the s1 part: fault in one", "the s2 part: fault in two"]
