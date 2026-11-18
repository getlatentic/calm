"""The language model a command runs on, named on its command line."""

from __future__ import annotations

from pathlib import Path

import dspy
import litellm
from calm.generation_log import GenerationLog, JsonLinesSink

from calm_dspy.log_recorder import GenerationLogRecorder
from calm_dspy.models.lm import lm_for
from calm_dspy.models.records import MODELS, call_as, recorded


def language_model(model: str, *, log: Path | None = None) -> dspy.LM:
    """A ``dspy.LM`` for *model*; with ``log``, every call is written to that file.

    A model the records know, such as ``deepseek-v4-flash``, is called through its own
    endpoint with its quirks applied, its key read from the variable its host names. Any
    other LiteLLM id is called as LiteLLM calls it, its key in its usual variable.
    """
    # LiteLLM's aiohttp transport closes its sessions when the interpreter is torn down, after
    # aiohttp's own module has gone, and prints a traceback. A command's few calls use httpx.
    litellm.disable_aiohttp_transport = True
    if log is not None:
        dspy.configure(callbacks=[GenerationLogRecorder(GenerationLog(JsonLinesSink(log)))])
    if model in MODELS:
        return lm_for(call_as(model))
    if recorded(model) is not None:
        return lm_for(model)
    return dspy.LM(model)
