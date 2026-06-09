"""The lesson-plan revision prompt must show the model clean field names only.

Verifies the ACTUAL text DSPy's ChatAdapter renders for the signature — not
just the pydantic schema in isolation. The two are different: the rendered
prompt includes every nested model's schema plus the signature docstring and
field descriptions, any of which can leak the canonical jargon keys
(kc_type / kc_focus / step_kind). The LM-facing aliases + the prose cleanup
must keep all of those out of the prompt.
"""

from __future__ import annotations

import dspy

from app.domains.artefacts.types.lesson_plan.drafting.infrastructure.dspy.signatures.lesson_plan_revision import (  # noqa: E501
    ReviseLessonPlanSignature,
)


def _rendered_prompt() -> str:
    messages = dspy.ChatAdapter().format(
        ReviseLessonPlanSignature,
        demos=[],
        inputs={
            "current_session_plan": {"plan_id": "LP-x"},
            "highlighted_part": "",
            "revision_instruction": "x",
            "conversation_summary": "",
            "prior_violations": [],
        },
    )
    return "\n\n".join(message["content"] for message in messages)


def test_prompt_uses_clean_names_not_canonical_jargon() -> None:
    prompt = _rendered_prompt()
    # Canonical storage keys are internal jargon — they must not reach the model,
    # neither as schema property names nor inside any description / docstring prose.
    assert "kc_type" not in prompt
    assert "kc_focus" not in prompt
    assert "step_kind" not in prompt
    # The clean LM-facing names are what the model is shown instead.
    assert "knowledge_type" in prompt
    assert "step_role" in prompt
