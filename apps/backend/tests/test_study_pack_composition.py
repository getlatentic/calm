"""No collaborator that opens a language-model client may be defaulted.

A default that constructs an LM turns a forgotten dependency into an
authentication error at request time, far from the cause. It happened: adding a
critic to the service silently sent every existing test to the provider, and 41
of them failed on a 401 after eight retries with nothing pointing at the reason.

So the rule is a test, not a convention — the model-backed seams are required
arguments and only ``live_study_pack_service`` knows the live implementations.
"""

from __future__ import annotations

import inspect

import pytest

from app.domains.experiments.study_pack.ports import (
    SectionCritic,
    SectionGenerator,
    SectionPersonaliser,
    SectionReviser,
)
from app.domains.experiments.study_pack.service import ConditionedStudyPackService

# The seams answered by a language model. Constructing an implementation of any
# of these opens a client, so none may have a default.
MODEL_BACKED = ("generator", "personaliser", "critic")


def test_the_model_backed_collaborators_have_no_defaults() -> None:
    parameters = inspect.signature(ConditionedStudyPackService).parameters
    for name in MODEL_BACKED:
        assert name in parameters, f"{name} is no longer a constructor argument"
        assert parameters[name].default is inspect.Parameter.empty, (
            f"{name!r} has a default. Constructing one opens an LM client, so a "
            "caller that forgets it would reach the provider instead of failing here."
        )


def test_forgetting_a_collaborator_fails_at_construction() -> None:
    """The whole point: the error names the missing dependency, not a 401."""
    with pytest.raises(TypeError) as raised:
        ConditionedStudyPackService()  # type: ignore[call-arg]
    message = str(raised.value)
    for name in MODEL_BACKED:
        assert name in message


def test_the_pure_collaborators_keep_their_defaults() -> None:
    """Building a request or running the validator costs nothing, so they default.

    The rule is about I/O at construction, not about defaults in general —
    stated here so the next reader does not over-apply it.
    """
    parameters = inspect.signature(ConditionedStudyPackService).parameters
    for name in ("builder", "validator", "reviser"):
        assert parameters[name].default is None


@pytest.mark.parametrize(
    "port", [SectionGenerator, SectionPersonaliser, SectionCritic, SectionReviser]
)
def test_every_model_backed_port_is_a_runtime_protocol_shape(port: type) -> None:
    """Each port declares methods only — a port with state is a class in disguise."""
    members = [name for name in vars(port) if not name.startswith("_")]
    assert members, f"{port.__name__} declares nothing"
    for name in members:
        assert inspect.iscoroutinefunction(getattr(port, name)), (
            f"{port.__name__}.{name} is not an async method; these seams are all awaited"
        )
