"""LLM synthetic rater for a single lesson step, plus a reading-order renderer.

The judge sees only the rendered step (prose with `[TABLE]`/`[FIGURE]` markers showing where
assets land) — blind to which sequencing strategy produced it — so it scores the teaching
flow, not the mechanism.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import dspy

from app.shared.json_types import JsonObject
from experiments.content_repair.validators import block_list

_ARRAY_MATH = re.compile(r"\$\$\s*\\begin\{array\}.*?\\end\{array\}\s*\$\$", re.DOTALL)
_BARE_ARRAY = re.compile(r"\\begin\{array\}.*?\\end\{array\}", re.DOTALL)
_FIGURE_BY_URL = {
    "007": "counting chart, 0 to 1,000,000,000 in millions",
    "008": "counting chart, 999,990,100 to 1,000,000,000",
}


def _figure_label(url: str) -> str:
    for key, desc in _FIGURE_BY_URL.items():
        if key in url:
            return desc
    return "figure"


def render_for_judge(step: JsonObject) -> str:
    """Render a step to reading order: prose text, with `[TABLE]`/`[FIGURE: …]` where assets sit."""
    lines: list[str] = []
    for block in block_list(step):
        block_type = str(block.get("type") or "")
        if block_type == "visual":
            lines.append(f"[FIGURE: {_figure_label(str(block.get('url') or ''))}]")
            continue
        content = str(block.get("content") or "")
        content = _ARRAY_MATH.sub("[TABLE: powers-of-ten table]", content)
        content = _BARE_ARRAY.sub("[TABLE: powers-of-ten table]", content)
        lines.append(content.strip())
    return "\n\n".join(line for line in lines if line)


class JudgeLessonStep(dspy.Signature):
    """You are an expert teacher reviewing ONE lesson step (a draft). Score it 1-5 on each
    axis. Judge only what you see; do not assume how it was produced. `[TABLE]` and
    `[FIGURE: …]` mark where a visual appears in the flow."""

    objective: str = dspy.InputField()
    grade: str = dspy.InputField()
    rendered_step: str = dspy.InputField()
    sequencing_score: int = dspy.OutputField(
        desc="1-5: do tables/figures appear where the prose refers to them, in a sensible order?"
    )
    coherence_score: int = dspy.OutputField(desc="1-5: does it read as one connected lesson?")
    pedagogy_score: int = dspy.OutputField(desc="1-5: pedagogically sound for objective+grade?")
    rationale: str = dspy.OutputField(desc="2-3 sentences justifying the scores.")


@dataclass
class JudgeScore:
    sequencing: int
    coherence: int
    pedagogy: int
    rationale: str

    @property
    def mean(self) -> float:
        return round((self.sequencing + self.coherence + self.pedagogy) / 3, 2)


def judge_step(
    step: JsonObject, *, objective: str, grade: str, lm: dspy.LM | None = None
) -> JudgeScore:
    judge = dspy.Predict(JudgeLessonStep)
    kwargs = {"objective": objective, "grade": grade, "rendered_step": render_for_judge(step)}
    if lm is not None:
        with dspy.context(lm=lm):
            prediction = judge(**kwargs)
    else:
        prediction = judge(**kwargs)

    def _clamp(value: object) -> int:
        try:
            return max(1, min(5, int(str(value))))
        except (TypeError, ValueError):
            return 1

    return JudgeScore(
        sequencing=_clamp(prediction.sequencing_score),
        coherence=_clamp(prediction.coherence_score),
        pedagogy=_clamp(prediction.pedagogy_score),
        rationale=str(prediction.rationale),
    )
