"""The language model a command runs on, named on its command line."""

from __future__ import annotations

from pathlib import Path

import dspy
import litellm
from calm.generation_log import GenerationLog, JsonLinesSink

from calm_dspy.log_recorder import GenerationLogRecorder


def language_model(model: str, *, log: Path | None = None) -> dspy.LM:
    """A ``dspy.LM`` for a LiteLLM model id; with ``log``, every call is written to that file.

    The provider's key is read from its usual environment variable, such as OPENAI_API_KEY.
    """
    # LiteLLM's aiohttp transport closes its sessions when the interpreter is torn down, after
    # aiohttp's own module has gone, and prints a traceback. A command's few calls use httpx.
    litellm.disable_aiohttp_transport = True
    if log is not None:
        dspy.configure(callbacks=[GenerationLogRecorder(GenerationLog(JsonLinesSink(log)))])
    return dspy.LM(model)
