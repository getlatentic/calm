"""Run one harness command with every model it builds answered from a cassette.

    python replaying.py <cassette> <module> [arguments...]

The harness builds its models through ``calm_dspy.models.lm.lm_for``, so each one is
wrapped there: the harness keeps its own model, endpoint and adapter, and only the answers
come from the recording. With ``CALM_RECORD=1``, or set to the cassette's file name, the
real model is called and its answers are recorded instead, which spends on that model.

It runs as its own process because the harnesses read their inputs from the folder they
start in, as a researcher runs them.
"""

from __future__ import annotations

import os
import runpy
import sys
import warnings
from pathlib import Path

import dspy
from calm_dspy.models import lm
from calm_dspy.models.replay import Cassette, ReplayLM

#: The exit status of a run that sent a request the cassette has no answer for.
MISSED = 3

# The harness runs in this process as __main__, out of pytest's reach, so it gets pytest's encoding
# rule here.
if sys.flags.warn_default_encoding:
    warnings.filterwarnings("error", category=EncodingWarning, module="(calm|__main__)")


def main() -> int:
    cassette_path, module, *arguments = sys.argv[1:]
    path = Path(cassette_path)
    cassette = Cassette(path, recording=os.environ.get("CALM_RECORD") in ("1", path.name))
    build = lm.lm_for

    def replaying(model: str, role: str = "generator") -> dspy.LM:
        return ReplayLM(build(model, role), cassette)

    lm.lm_for = replaying  # type: ignore[assignment]
    sys.argv = [module, *arguments]
    try:
        runpy.run_module(module, run_name="__main__", alter_sys=True)
    except SystemExit as stopped:
        if stopped.code not in (0, None):
            raise
    return MISSED if cassette.missed else 0


if __name__ == "__main__":
    raise SystemExit(main())
