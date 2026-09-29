"""Which loop the engine writes and checks with: DSPy's, DeepAgents', OpenCode's or dsh's.

The loop is an experimental condition, so it is chosen in code, where a run records it,
not in an environment a run cannot record.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum

import dspy

from app.config import CONFIG
from app.domains.content_engine.infrastructure.checker import PartChecker
from app.domains.content_engine.infrastructure.engine import Checker, Writer
from app.domains.content_engine.infrastructure.harness.chat_log import ChatModelLog
from app.domains.content_engine.infrastructure.harness.deep_agents import (
    DeepAgentsChecker,
    DeepAgentsWriter,
)
from app.domains.content_engine.infrastructure.harness.dsh import DshChecker, DshWriter
from app.domains.content_engine.infrastructure.harness.dsh_agent import DshModel
from app.domains.content_engine.infrastructure.harness.models import (
    generator_chat_model,
    generator_route,
)
from app.domains.content_engine.infrastructure.harness.opencode import (
    OpenCodeChecker,
    OpenCodeWriter,
)
from app.domains.content_engine.infrastructure.harness.opencode_session import Model
from app.domains.content_engine.infrastructure.writer import EngineWriter
from app.domains.replay.application.recorder import GenerationLog
from app.infra.dspy_lm import build_dspy_lm, sampling_settings


class Harness(str, Enum):
    DSPY = "dspy"
    DEEP_AGENTS = "deepagents"
    OPENCODE = "opencode"
    DEEPSEEK = "dsh"


#: The loop the app's engine runs. DSPy until an experiment says otherwise (#208).
ENGINE_HARNESS = Harness.DSPY


@dataclass(frozen=True)
class Loop:
    """A fresh writer and checker for each draft, on the chosen harness."""

    writer: Callable[[], Writer]
    checker: Callable[[], Checker]


def _dspy(lm: dspy.BaseLM | None) -> Loop:
    return Loop(
        lambda: EngineWriter(lm or build_dspy_lm()), lambda: PartChecker(lm or build_dspy_lm())
    )


def _deep_agents() -> Loop:
    def log() -> list[ChatModelLog]:
        model = generator_chat_model().model_name
        return [ChatModelLog(f"openai/{model}")] if CONFIG.replay_logging else []

    return Loop(
        lambda: DeepAgentsWriter(generator_chat_model(), log()),
        lambda: DeepAgentsChecker(generator_chat_model(), log()),
    )


def _opencode() -> Loop:
    def model() -> Model:
        return Model(*generator_route())

    log = GenerationLog() if CONFIG.replay_logging else None
    temperature = sampling_settings().get("temperature")
    heat = float(temperature) if isinstance(temperature, (int, float)) else None
    return Loop(
        lambda: OpenCodeWriter(model(), log, temperature=heat),
        lambda: OpenCodeChecker(model(), log, temperature=heat),
    )


def _dsh() -> Loop:
    def model() -> DshModel:
        return DshModel(*generator_route())

    log = GenerationLog() if CONFIG.replay_logging else None
    return Loop(lambda: DshWriter(model(), log), lambda: DshChecker(model(), log))


def loop_for(harness: Harness = ENGINE_HARNESS, *, lm: dspy.BaseLM | None = None) -> Loop:
    """The writer and checker of ``harness``; ``lm`` is DSPy's model, when it is given."""
    if harness is Harness.DEEP_AGENTS:
        return _deep_agents()
    if harness is Harness.OPENCODE:
        return _opencode()
    if harness is Harness.DEEPSEEK:
        return _dsh()
    return _dspy(lm)
