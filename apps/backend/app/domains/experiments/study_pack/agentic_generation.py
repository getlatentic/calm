"""Agentic section generation: the model reads its sources instead of receiving them.

A ``Toolset`` is any callable from (request, unit) to a tool list, so the arm
chooses how sources are delivered and this module never branches on it.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from pathlib import Path

import dspy

from app.domains.experiments.study_pack.generation import (
    StudyPackSectionGenerator,
    prompt_lesson,
    prompt_unit,
    section_from_draft,
)
from app.domains.experiments.study_pack.requests import (
    ArtefactSpec,
    DraftSection,
    GenerationPolicyContext,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.tracing import record, trajectory_of

Toolset = Callable[[StudyPackGenerationRequest, StudyPackGenerationUnit], list]


class GenerateSectionByReadingSignature(dspy.Signature):
    """Write one section of the artefact described in artefact_spec, for its audience.

    The teaching source material is NOT in this prompt: use the tools to list
    the source documents and read them before writing anything. Ground every
    claim in what you actually read, and follow every requirement in
    artefact_spec and every rule in the policy exactly. The prose never
    mentions where any of it came from. Preserve the given lesson objective.
    """

    artefact_spec: ArtefactSpec = dspy.InputField(
        desc="What is being produced, for whom, under which requirements."
    )
    policy: GenerationPolicyContext = dspy.InputField(
        desc="The generation rules to follow exactly."
    )
    lesson_context: dict = dspy.InputField(
        desc="Subject, grade, topic, subtopic, and lesson objectives."
    )
    unit_context: dict = dspy.InputField(
        desc=(
            "What this section teaches: the lesson objective, the teacher's planning "
            "labels and activities for its step, and the labels/captions of figures "
            "that will travel with the section."
        )
    )
    section: DraftSection = dspy.OutputField(desc="The finished section, ready for its reader.")


def materialize_workspace(notes: dict[str, str], root: Path) -> Path:
    """Write each note as its own markdown file, verbatim — TikZ figures included."""
    root.mkdir(parents=True, exist_ok=True)
    for step_id, note in notes.items():
        (root / f"{step_id}.md").write_text(note, encoding="utf-8")
    return root


def numbered(lines: list[str], start_line: int, end_line: int | None) -> str:
    """Lines as the tools show them: 1-indexed, inclusive, each prefixed by its number."""
    start = max(start_line, 1)
    end = len(lines) if end_line is None else min(end_line, len(lines))
    return "\n".join(
        f"{index}: {line}" for index, line in enumerate(lines[start - 1 : end], start=start)
    )


def file_tools(root: Path) -> list:
    """Reading tools over one workspace directory — it holds exactly what may be read."""

    def available() -> list[Path]:
        return sorted(root.glob("*.md"))

    def list_notes() -> list[dict]:
        """List the lesson-note files available to read: name and total lines."""
        return [
            {"file": path.name, "lines": len(path.read_text().splitlines())} for path in available()
        ]

    def read_note(file: str, start_line: int = 1, end_line: int | None = None) -> str:
        """Read a note file (1-indexed, inclusive). Omit end_line to read to the end."""
        path = root / Path(file).name
        if path.suffix != ".md" or not path.exists():
            return f"No file named {file!r}. Available: {[p.name for p in available()]}"
        return numbered(path.read_text().splitlines(), start_line, end_line)

    return [list_notes, read_note]


def reading_tools(unit: StudyPackGenerationUnit) -> list:
    """File-style tools over one unit's evidence documents."""
    documents = {item.source_ref: item for item in unit.source_evidence}

    def list_documents() -> list[dict]:
        """List the source documents available to read: name, title, and total lines."""
        return [
            {"document": ref, "title": item.title or "", "lines": len(item.excerpt.splitlines())}
            for ref, item in documents.items()
        ]

    def read_document(document: str, start_line: int = 1, end_line: int | None = None) -> str:
        """Read a source document (1-indexed, inclusive). Omit end_line to read to the end."""
        item = documents.get(document)
        if item is None:
            return f"No document named {document!r}. Available: {sorted(documents)}"
        lines = item.excerpt.splitlines()
        if max(start_line, 1) > len(lines):
            return f"{document} has only {len(lines)} lines."
        return numbered(lines, start_line, end_line)

    return [list_documents, read_document]


def evidence_toolset() -> Toolset:
    """Sources arrive on the unit."""
    return lambda request, unit: reading_tools(unit)


def workspace_toolset(root: Path) -> Toolset:
    """Sources are the files in this condition's own workspace."""
    return lambda request, unit: file_tools(root)


async def run_agent(agent: dspy.Module, lm: dspy.LM, inputs: dict) -> dspy.Prediction:
    """Await an agent loop; ReActV2 is sync-only upstream, so thread that one."""
    with dspy.settings.context(lm=lm):
        if hasattr(agent, "aforward"):
            return await agent.acall(**inputs)
        return await asyncio.to_thread(agent, **inputs)


class AgenticStudyPackSectionGenerator:
    """Drop-in replacement for the packed generator: an agent over reading tools."""

    def __init__(
        self,
        *,
        lm: dspy.BaseLM,
        toolset: Toolset,
        loop: type[dspy.Module] = dspy.ReAct,
        max_iters: int = 8,
        label: str = "agentic",
    ) -> None:
        self.lm = lm
        self.toolset = toolset
        self.loop = loop
        self.max_iters = max_iters
        self.label = label

    async def generate_section(
        self, *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
    ) -> StudyPackSectionOutput:
        agent = self.loop(
            GenerateSectionByReadingSignature,
            tools=self.toolset(request, unit),
            max_iters=self.max_iters,
        )
        result = await run_agent(
            agent,
            self.lm,
            {
                "artefact_spec": request.artefact_spec,
                "policy": request.policy,
                "lesson_context": prompt_lesson(request.lesson_context),
                "unit_context": prompt_unit(unit),
            },
        )
        record(
            {
                "kind": "generate",
                "engine": self.label,
                "unit_id": unit.unit_id,
                "trajectory": trajectory_of(result),
            }
        )
        return section_from_draft(result.section, unit)

    async def generate_pack(
        self, *, request: StudyPackGenerationRequest
    ) -> list[StudyPackSectionOutput]:
        sections = await asyncio.gather(
            *(self.generate_section(request=request, unit=unit) for unit in request.units)
        )
        return list(sections)

    async def repair_section(self, **kwargs: object) -> StudyPackSectionOutput:
        """Repair stays packed: a minimal edit needs the failing text, not a research loop."""
        packed = StudyPackSectionGenerator(lm=self.lm)
        return await packed.repair_section(**kwargs)  # type: ignore[arg-type]
