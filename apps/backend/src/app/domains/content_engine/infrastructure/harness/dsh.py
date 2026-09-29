"""The writer and checker on DeepSeek Harness: dsh's agent loop, spoken to over ACP.

The writer reaches the draft through the relay, so the model is offered the DSPy writer's
three tools and nothing else. dsh has no structured output, so the checker answers through
a tool of one call, as DeepAgents' and OpenCode's checkers do; a verdict its schema does not
allow is refused there, and the model may answer again.
"""

from __future__ import annotations

import json

from mcp import Client
from mcp.types import Tool

from app.domains.content_engine.infrastructure.harness.acp import Turn, http_server
from app.domains.content_engine.infrastructure.harness.answer_tool import answering
from app.domains.content_engine.infrastructure.harness.brief import (
    CHECKER_PROMPT,
    CHECKER_STEPS,
    WRITER_PROMPT,
    Verdict,
    answer_again,
    checker_message,
    refusal,
    turns_for,
    verdict_of,
    writer_message,
)
from app.domains.content_engine.infrastructure.harness.dsh_agent import DshModel, Run, dsh_run
from app.domains.content_engine.infrastructure.harness.relay import relayed
from app.domains.content_engine.infrastructure.writer import WRITER_TOOLS, WriterStoppedError
from app.domains.replay.application.recorder import Generation, GenerationLog, current_tags
from app.shared.json_types import JsonObject

#: The checker's answer tool: the Verdict schema, called once.
VERDICT_TOOL = Tool(
    name="give_verdict",
    description="Answer with the part's real errors; an empty list when it has none.",
    input_schema=Verdict.model_json_schema(),
)


def _usage(call: JsonObject) -> JsonObject | None:
    usage = call.get("usage")
    if not isinstance(usage, dict):
        return None
    return {"input_tokens": usage.get("inputTokens"), "output_tokens": usage.get("outputTokens")}


class _Recorded:
    def __init__(self, model: DshModel, log: GenerationLog | None = None) -> None:
        self._model = model
        self._log = log

    def _record(self, run: Run) -> None:
        """Log every model call of the run, with the tokens dsh counted for it."""
        if self._log is None:
            return
        tags = current_tags()
        for call in run.model_calls():
            request = {"harness": "dsh", "turn": call.get("turn"), "step": call.get("step")}
            response = {"message": call.get("message")}
            model = f"openai/{self._model.id}"
            self._log.record(Generation(model, dict(tags), request, response, None, _usage(call)))


def _stopped(turn: Turn) -> str:
    """Why a turn ended short of its own end, or nothing when it ended by itself."""
    return "" if turn.stop_reason == "end_turn" else f"stop reason {turn.stop_reason!r}"


class DshWriter(_Recorded):
    async def write(
        self, client: Client, draft: JsonObject, lesson: JsonObject, *, feedback: str
    ) -> str:
        """Fill the draft through ``client``. Returns the writer's summary of what it did."""
        async with (
            relayed(client, frozenset(WRITER_TOOLS)) as relay,
            dsh_run(self._model, WRITER_PROMPT) as run,
        ):
            engine = http_server("engine", relay.url, relay.headers())
            session = await run.agent.new_session(run.home, (engine,))
            turn = await run.agent.prompt(
                session, writer_message(draft, lesson, feedback), model_calls=turns_for(draft)
            )
            self._record(run)
        if _stopped(turn):
            raise WriterStoppedError(f"the writer stopped: {_stopped(turn)}")
        return turn.text


class DshChecker(_Recorded):
    async def errors(
        self, brief: JsonObject, unit: dict[str, object], part: JsonObject
    ) -> list[str]:
        """The part's real errors; empty when it has none."""
        async with (
            answering(VERDICT_TOOL, Verdict) as (endpoint, answer),
            dsh_run(self._model, CHECKER_PROMPT) as run,
        ):
            verdict = http_server("answer", endpoint.url, endpoint.headers())
            session = await run.agent.new_session(run.home, (verdict,))

            def answered() -> bool:
                return answer.arguments is not None

            message = checker_message(brief, unit, part)
            turn = await run.agent.prompt(
                session, message, model_calls=CHECKER_STEPS, done=answered
            )
            reason = None if answered() else refusal(_in_text(turn))
            if reason is not None and turn.model_calls < CHECKER_STEPS:
                left = CHECKER_STEPS - turn.model_calls
                turn = await run.agent.prompt(
                    session, answer_again(reason), model_calls=left, done=answered
                )
            self._record(run)
        if answer.arguments is not None:
            return verdict_of(answer.arguments)
        return verdict_of(_in_text(turn))


def _in_text(turn: Turn) -> object:
    """An answer the model wrote as text instead of calling its answer tool: JSON, or the text."""
    try:
        return json.loads(turn.text)
    except json.JSONDecodeError:
        return turn.text or None
