"""Deterministic prompt fingerprints captured at the actual model-call boundary."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import cast

import dspy
from pydantic import BaseModel, ConfigDict, Field


class PromptProvenance(BaseModel):
    """Prompt components that materially contributed to one generated result."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    components: dict[str, str] = Field(default_factory=dict)

    @property
    def composite_fingerprint(self) -> str | None:
        """Return one stable database key for the complete component manifest."""
        if not self.components:
            return None
        encoded = json.dumps(self.components, sort_keys=True, separators=(",", ":")).encode()
        return f"prompt-{hashlib.sha256(encoded).hexdigest()[:12]}"


@dataclass
class PromptTrace:
    """Mutable call-scope recorder whose snapshot is immutable and persistable."""

    components: dict[str, str] = field(default_factory=dict)

    def record(self, component: str, signature: type[dspy.Signature]) -> None:
        fingerprint = fingerprint_signature(signature)
        existing = self.components.get(component)
        if existing is not None and existing != fingerprint:
            raise ValueError(
                f"prompt component {component!r} used multiple signatures in one result"
            )
        self.components[component] = fingerprint

    def snapshot(self) -> PromptProvenance:
        return PromptProvenance(components=dict(self.components))


_ACTIVE_TRACE: ContextVar[PromptTrace | None] = ContextVar("study_pack_prompt_trace", default=None)


@contextmanager
def capture_prompt_provenance() -> Iterator[PromptTrace]:
    """Capture prompt signatures used by model calls inside one generated result."""
    trace = PromptTrace()
    token = _ACTIVE_TRACE.set(trace)
    try:
        yield trace
    finally:
        _ACTIVE_TRACE.reset(token)


def record_prompt(component: str, signature: type[dspy.Signature]) -> None:
    """Record a prompt only when a conditioned-generation capture is active."""
    trace = _ACTIVE_TRACE.get()
    if trace is not None:
        trace.record(component, signature)


def fingerprint_signature(signature: type[dspy.Signature]) -> str:
    """Hash every prompt-reaching instruction, field description, and schema."""
    parts = [str(signature.instructions)]
    for name, model_field in {**signature.input_fields, **signature.output_fields}.items():
        raw = model_field.json_schema_extra
        extra = cast("dict[str, object]", raw) if isinstance(raw, dict) else {}
        description = extra.get("desc")
        parts.append(f"{name}:{description if isinstance(description, str) else ''}")
    parts.append(json.dumps(signature.model_json_schema(), sort_keys=True, default=str))
    digest = hashlib.sha256("\n".join(parts).encode()).hexdigest()
    return f"prompt-{digest[:12]}"
