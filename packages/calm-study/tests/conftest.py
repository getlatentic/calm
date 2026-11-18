"""No test inherits a model, endpoint or key from the developer's machine."""

from __future__ import annotations

import pytest

#: The model settings a developer's shell or ``.env`` may hold. ``import litellm`` loads
#: ``.env`` into ``os.environ`` as a side effect, so they are cleared per test.
ROLE_SETTINGS = (
    "GENERATOR_API_BASE",
    "GENERATOR_API_KEY",
    "GENERATOR_MODEL",
    "GENERATOR_PROVIDER",
    "JUDGE_API_BASE",
    "JUDGE_API_KEY",
    "JUDGE_MODEL",
    "JUDGE_PROVIDER",
    "LLM_API_BASE",
    "LLM_API_KEY",
    "BEDROCK_ENDPOINT",
    "AWS_BEARER_TOKEN_BEDROCK",
    "OPENROUTER_API_KEY",
)


@pytest.fixture(autouse=True)
def _no_ambient_llm_config(monkeypatch: pytest.MonkeyPatch) -> None:
    for setting in ROLE_SETTINGS:
        monkeypatch.delenv(setting, raising=False)
    # Building an LM resolves a real host and demands its key: this stand-in, never the
    # developer's. A test about a missing key deletes it itself.
    monkeypatch.setenv("BEDROCK_MANTLE_API_KEY", "test-key-not-a-real-one")
