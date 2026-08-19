"""The blinded rating pass as code, and the two properties that make it a measurement.

The study's 144 judgments were produced by hand-dispatched agents. Moving the pass
into the repository is only worth it if the pass is the same one, so these pin the
things that would quietly stop it being the same: the packet it reads, one candidate
per call, and a judge that is not the generator.

No API call — the LM boundary is replaced by the recorder, as in the leakage suite.
"""

from __future__ import annotations

import asyncio

import pytest
from recording_lm import RecordingLM, completion

from app.domains.evaluation.application.constants import H1_RUBRIC
from experiments.h1_condition_eval.collect_judgments import DIMENSIONS, _check_shape
from experiments.h1_condition_eval.judge import (
    JudgeModelError,
    RatePacket,
    build_judge_lm,
    judge_packet,
    judge_run,
)


def _rating(score: int = 4) -> dict[str, object]:
    return {"score": score, "evidence": ["a concrete observation"], "rationale": "because."}


def _answer(score: int = 4) -> str:
    return completion(**{dimension: _rating(score) for dimension in DIMENSIONS})


def test_the_judge_rates_every_frozen_dimension_and_nothing_else() -> None:
    """The signature IS the rubric — a dimension added to one and not the other shows here."""
    outputs = set(RatePacket.output_fields)
    assert outputs == set(DIMENSIONS)
    assert outputs == {str(criterion["criterion_id"]) for criterion in H1_RUBRIC}


def test_a_judgment_passes_the_collector_that_guards_a_hand_run() -> None:
    """An in-code pass meets the same refusals, so neither route can write a bad set."""
    lm = RecordingLM(_answer())
    judgment = asyncio.run(judge_packet({"candidate_id": "cand-1", "body": "packet"}, lm=lm))

    assert judgment["candidate_id"] == "cand-1"
    _check_shape(__import__("pathlib").Path("cand-1.json"), judgment)


def test_each_candidate_is_judged_in_its_own_call() -> None:
    """Two packs to one judge invites it to decide which is meant to win.

    That is the design's core blinding property, and it is the one a concurrency
    refactor would silently break — so it is asserted on the calls, not the docs.
    """
    packets = [{"candidate_id": f"cand-{n}", "body": f"packet {n}"} for n in range(3)]
    lm = RecordingLM(*(_answer() for _ in packets))

    async def run() -> list[dict[str, object]]:
        return [await judge_packet(packet, lm=lm) for packet in packets]

    judged = asyncio.run(run())

    assert len(lm.sent) == len(packets)
    assert {j["candidate_id"] for j in judged} == {"cand-0", "cand-1", "cand-2"}
    for index, body in enumerate(lm.prompts):
        assert f"packet {index}" in body
        for other in range(3):
            if other != index:
                assert f"packet {other}" not in body


def test_a_judge_may_not_be_the_model_that_wrote_the_packs(monkeypatch: pytest.MonkeyPatch) -> None:
    """A model marking its own homework is not a measurement."""
    monkeypatch.setattr(
        "experiments.h1_condition_eval.judge.active_model_name", lambda: "openrouter/some/model"
    )

    with pytest.raises(JudgeModelError):
        build_judge_lm("openrouter/some/model")

    assert build_judge_lm("openrouter/other/model").model == "openrouter/other/model"


def test_the_run_pass_judges_every_candidate_the_packets_contain(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    packets = [{"candidate_id": f"cand-{n}", "body": f"packet {n}"} for n in range(4)]
    monkeypatch.setattr("experiments.h1_condition_eval.judge.build", lambda label: (packets, []))
    lm = RecordingLM(*(_answer() for _ in packets))

    judged = asyncio.run(judge_run("any-run", lm=lm, concurrency=2))

    assert {j["candidate_id"] for j in judged} == {p["candidate_id"] for p in packets}
    assert len(lm.sent) == len(packets)
