"""The language model a command runs on, named on its command line."""

from __future__ import annotations

import argparse
from collections.abc import Callable
from pathlib import Path

import dspy
import litellm
from calm.generation_log import GenerationLog, JsonLinesSink

from calm_dspy.log_recorder import GenerationLogRecorder
from calm_dspy.models.lm import adapter_for, lm_for, speaks_responses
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
    known = _recorded_id(model)
    if known is None:
        return dspy.LM(model)
    return lm_for(known, responses=speaks_responses(known))


def _recorded_id(model: str) -> str | None:
    """The id a model the records know is called as; ``None`` for any other LiteLLM id."""
    if model in MODELS:
        return call_as(model)
    return model if recorded(model) is not None else None


def with_model_transport(
    run: Callable[[argparse.Namespace], int],
) -> Callable[[argparse.Namespace], int]:
    """``run``, with the output contract its ``--model``'s record pairs with its endpoint.

    Set for the run alone, so a command leaves no adapter behind in the process.
    """

    def transported(args: argparse.Namespace) -> int:
        known = _recorded_id(args.model)
        if known is None:
            return run(args)
        with dspy.context(adapter=adapter_for(known)):
            return run(args)

    return transported
