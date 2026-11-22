"""What OpenCode is told about the model it calls."""

from __future__ import annotations

from app.domains.content_engine.infrastructure.harness.opencode_session import Model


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
