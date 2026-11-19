"""What an LM built for a model reports is what the model's record says, not litellm's guess.

dspy reads these to decide what a request carries: a ``tools`` list for native tool calls,
and ``reasoning_effort`` in place of a ``dspy.Reasoning`` field such as ReActV2's
``next_thought``. litellm guesses both from the id, and refuses at call time a parameter
the entry registered for the id does not name, so an undeclared one fails the first call.
"""

from __future__ import annotations

import litellm
import pytest

from calm_dspy.models.lm import lm_for
from calm_dspy.models.records import HOSTS, MODELS

NATIVE = sorted(name for name, model in MODELS.items() if model.supports_native_tools)


@pytest.mark.parametrize("name", NATIVE)
def test_the_built_lm_reports_the_recorded_capabilities(
    name: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = MODELS[name]
    for key in HOSTS[model.host].key_env:
        monkeypatch.setenv(key, "test-key-not-a-real-one")

    lm = lm_for(model.call_as)

    assert lm.supports_function_calling
    assert lm.supports_reasoning is model.takes_reasoning_effort
    registered = litellm.get_model_info(model.call_as).get("supports_reasoning")
    assert bool(registered) is model.takes_reasoning_effort
