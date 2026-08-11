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

from app.domains.experiments.study_pack import service as service_module
from app.domains.experiments.study_pack.ports import (
    SectionCritic,
    SectionGenerator,
    SectionPersonaliser,
    SectionReviser,
)
from app.domains.experiments.study_pack.requests import StudyPackGenerationUnit
from app.domains.experiments.study_pack.service import (
    ConditionedStudyPackService,
    _cleared,
)


class _Marker:
    """Stands in for the LM client: identity is the whole point of it."""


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


def test_the_composition_root_wires_each_collaborator_to_its_own_parameter(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The one function that constructs LM clients, and nothing checked it.

    Requiring the collaborators moved the wiring here; a swap between generator
    and personaliser would type-check, construct, and ship — the personalise
    path would silently run the generation module. Constructors are stubbed so
    this asserts the wiring without opening a client.
    """
    built: dict[str, object] = {}

    def _stub(name: str) -> type:
        class _Stub:
            def __init__(self, *, lm: object) -> None:
                built[name] = self
                self.lm = lm

        _Stub.__name__ = f"Stub{name}"
        return _Stub

    for name, attribute in (
        ("generator", "StudyPackSectionGenerator"),
        ("personaliser", "ExperimentStudyPackPersonaliser"),
        ("critic", "StudyPackCritic"),
    ):
        monkeypatch.setattr(service_module, attribute, _stub(name))

    built_service = service_module.live_study_pack_service()

    assert built_service.generator is built["generator"]
    assert built_service.personaliser is built["personaliser"]
    assert built_service.critic is built["critic"]
    # The pure collaborators are still constructed, and the optional one stays off.
    assert built_service.builder is not None
    assert built_service.validator is not None
    assert built_service.reviser is None


def test_the_composition_root_gives_every_collaborator_the_same_client(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """One run, one LM. Three separately-built clients could disagree.

    The run records a single model, routing block and sampling setting for all
    three, and the harness switches all of those per arm with process-wide
    setters — so building a client per collaborator makes that record a claim
    about whichever one happened to be constructed first.
    """
    monkeypatch.setattr(service_module, "build_dspy_lm", lambda: _Marker())

    built_service = service_module.live_study_pack_service()

    clients = {
        id(built_service.generator.lm),
        id(built_service.personaliser.lm),
        id(built_service.critic.lm),
    }
    assert len(clients) == 1


def test_clearing_a_field_that_does_not_exist_is_an_error() -> None:
    """``model_copy(update=...)`` accepts unknown keys even under extra=forbid.

    So the guard is the only thing standing between a renamed field and a strip
    that silently stops stripping. It needs its own test, because a disabled
    guard looks exactly like a working one until a rename happens.
    """
    unit = StudyPackGenerationUnit(unit_id="u", lesson_objective_id="o", objective_text="t")
    with pytest.raises(AttributeError) as raised:
        _cleared(unit, {"step_contentt": None})
    assert "step_contentt" in str(raised.value)
    # And a real field still clears.
    assert _cleared(unit, {"objective_text": ""}).objective_text == ""
