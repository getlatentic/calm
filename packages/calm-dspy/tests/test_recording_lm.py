"""The recorder keeps what was sent and refuses a call it has no reply for."""

from __future__ import annotations

import dspy
import pytest

from calm_dspy.models.recording import RecordingLM, UnscriptedCallError, completion


class Echo(dspy.Signature):
    question: str = dspy.InputField()
    answer: str = dspy.OutputField()


def test_it_records_the_messages_the_adapter_sent() -> None:
    lm = RecordingLM(completion(answer="four"))

    with dspy.context(lm=lm, adapter=dspy.ChatAdapter()):
        result = dspy.ChainOfThought(Echo)(question="two plus two?")

    assert result.answer == "four"
    assert len(lm.sent) == 1
    assert "two plus two?" in lm.prompt()


def test_a_call_past_the_script_is_refused() -> None:
    lm = RecordingLM()

    with dspy.context(lm=lm, adapter=dspy.ChatAdapter()), pytest.raises(UnscriptedCallError):
        dspy.Predict(Echo)(question="anything?")
