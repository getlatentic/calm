"""H1 (C0–C4) generation auto-starts when an experiment is created.

Because creating an experiment requires an already-approved (frozen) plan, the
moment of creation is the "plan is frozen" trigger: ``create_or_get_experiment``
fires H1 generation itself, so the researcher never presses a button in the
happy path. The auto-start is best-effort — a failure is swallowed so it never
blocks experiment creation (the lab page then offers a manual retry).
"""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

from app.domains.experiments.application.execution_service import ExecutionApplicationService
from app.domains.experiments.application.service import ExperimentApplicationService
from app.domains.experiments.domain import Hypothesis


@pytest.mark.asyncio
async def test_auto_start_fires_h1_generation(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[tuple[str, Hypothesis]] = []

    async def fake_start(self: Any, **kwargs: Any) -> Any:
        calls.append((kwargs["experiment_id"], kwargs["hypothesis"]))
        return SimpleNamespace(execution_id="EXE-auto")

    monkeypatch.setattr(ExecutionApplicationService, "start_execution", fake_start)

    service = ExperimentApplicationService()
    await service._auto_start_h1_generation(
        db=None,  # type: ignore[arg-type]
        experiment=SimpleNamespace(experiment_id="EXP-auto"),  # type: ignore[arg-type]
    )

    assert calls == [("EXP-auto", Hypothesis.H1)]


@pytest.mark.asyncio
async def test_auto_start_swallows_failures(monkeypatch: pytest.MonkeyPatch) -> None:
    async def boom(self: Any, **kwargs: Any) -> Any:
        raise RuntimeError("dispatch exploded")

    monkeypatch.setattr(ExecutionApplicationService, "start_execution", boom)

    service = ExperimentApplicationService()
    # Must NOT raise — experiment creation cannot be blocked by a generation hiccup.
    await service._auto_start_h1_generation(
        db=None,  # type: ignore[arg-type]
        experiment=SimpleNamespace(experiment_id="EXP-auto"),  # type: ignore[arg-type]
    )
