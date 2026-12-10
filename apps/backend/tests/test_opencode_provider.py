"""What OpenCode is told about the model it calls."""

from __future__ import annotations

import shutil

import pytest

from app.domains.content_engine.infrastructure.harness.opencode import OpenCodeChecker
from app.domains.content_engine.infrastructure.harness.opencode_session import Model
from tests.captured_log import captured_log
from tests.openai_stub import stub_model, tool_call


def _models(model: Model) -> dict[str, dict[str, object]]:
    provider = model.provider()
    models = provider["models"]
    assert isinstance(models, dict)
    return {name: value for name, value in models.items() if isinstance(value, dict)}


def test_a_model_takes_the_temperature_an_agent_pins() -> None:
    entry = _models(Model("openai.gpt-oss-120b", "http://host/v1", "key"))["openai.gpt-oss-120b"]
    assert entry["temperature"] is True


def test_gemma_is_asked_for_low_reasoning_effort() -> None:
    entry = _models(Model("google.gemma-4-31b", "http://host/openai/v1", "key"))[
        "google.gemma-4-31b"
    ]
    assert entry["options"] == {"reasoningEffort": "low"}


@pytest.mark.asyncio
@pytest.mark.skipif(shutil.which("opencode") is None, reason="install OpenCode 2.4.4 (or 1.18.32)")
async def test_a_models_reasoning_effort_is_sent_with_each_call() -> None:
    with stub_model(lambda _body: tool_call("StructuredOutput", {"errors": []})) as (stub, url):
        await OpenCodeChecker(Model("google.gemma-4-31b", url, "k")).errors(
            {"type": "t"}, {"unit_id": "u"}, {"text": "x"}
        )

    assert stub.requests
    assert all(body.get("reasoning_effort") == "low" for body in stub.requests)


@pytest.mark.asyncio
@pytest.mark.skipif(shutil.which("opencode") is None, reason="install OpenCode 2.4.4 (or 1.18.32)")
async def test_each_call_of_a_reading_is_logged_with_how_long_it_took() -> None:
    log, rows = captured_log()
    with stub_model(lambda _body: tool_call("StructuredOutput", {"errors": []})) as (_, url):
        await OpenCodeChecker(Model("google.gemma-4-31b", url, "k"), log).errors(
            {"type": "t"}, {"unit_id": "u"}, {"text": "x"}
        )

    assert rows.events
    assert all(isinstance(row["duration_ms"], float) for row in rows.events), rows.events
