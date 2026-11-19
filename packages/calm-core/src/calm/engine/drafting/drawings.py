"""Drawings checked by drawing them with TeX, off the event loop."""

from __future__ import annotations

import asyncio

from calm.text.tikz_svg import tikz_problem


class TexDrawings:
    async def problem(self, source: str) -> str | None:
        return await asyncio.to_thread(tikz_problem, source)
