"""The harness that produced a run, as a dimension rather than a name.

An arm name is a label; `compose-v2` says nothing about what varies. Four things do, and
each has changed a result on its own: which generator module runs, which agent loop drives
it, which contract family it renders, and how evidence reaches it.

The fifth is the one that cost most. A half-adopted dspy upgrade turned prompt-parsed
`ReAct` into native tool calling and produced five duds out of six before anyone noticed,
because the arm name did not move and nothing recorded the library version. So the version
is captured at run time and travels with the run.

Nothing here defaults. An arm with no declared harness raises, and a run whose harness is
unrecorded is refused — a silent default is exactly the failure this exists to prevent.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from importlib.metadata import PackageNotFoundError, version
from typing import Literal

Delivery = Literal["in_prompt", "read_tools", "workspace_files"]
"""How the teaching evidence reaches the model: serialized into the prompt, fetched by a
tool call, or read off disk."""

Loop = Literal["none", "ReAct", "ReActV2"]
"""The agent loop, or none for a single-shot predictor."""


@dataclass(frozen=True)
class Harness:
    """What produced a pack, other than the condition and the model."""

    module: str
    """The generator class: GenerateSection, ComposeSection, GenerateSectionFromSources."""
    loop: Loop
    contract_family: Literal["shared", "leveled", "composed", "from_sources"]
    evidence_delivery: Delivery

    def recorded(self) -> dict[str, str]:
        """The harness as it is written into a run, with the library version resolved."""
        return {**asdict(self), "dspy_version": dspy_version()}


def dspy_version() -> str:
    """The installed dspy, captured per run. A point release has changed behaviour here."""
    try:
        return version("dspy")
    except PackageNotFoundError:  # pragma: no cover - dspy is a hard dependency
        return "unknown"


def require_harness(arm_name: str, harness: Harness | None) -> Harness:
    """Refuse an arm that has not declared what produced it."""
    if harness is None:
        raise ValueError(
            f"generator arm {arm_name!r} declares no harness. Every arm states its module, "
            "loop, contract family and evidence delivery; a silent default is how the dspy "
            "3.1.3 to 3.3.0b1 upgrade produced five duds out of six."
        )
    return harness


def require_recorded(record: dict[str, object], where: str) -> dict[str, str]:
    """Refuse a run record whose harness is missing or partial."""
    harness = record.get("harness")
    expected = {"module", "loop", "contract_family", "evidence_delivery", "dspy_version"}
    if not isinstance(harness, dict) or expected - set(harness):
        missing = expected - set(harness) if isinstance(harness, dict) else expected
        raise ValueError(f"{where} records no harness; missing {sorted(missing)}")
    return {key: str(value) for key, value in harness.items()}
