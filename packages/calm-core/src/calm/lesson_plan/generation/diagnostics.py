from __future__ import annotations

import json
from dataclasses import asdict, is_dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import cast

from pydantic import BaseModel

from calm.json_types import JsonObject
from calm.lesson_plan.dspy.modules.artifacts import (
    GenerationArtifacts,
)
from calm.lesson_plan.dspy.modules.generator import (
    LessonGenerationArtifacts,
)
from calm.lesson_plan.generation.types import (
    NormalizedLessonDraft,
)
from calm.lesson_plan.generation_inputs import (
    LessonGenerationSession,
    PreparedGenerationInputs,
    TextbookRecordPayload,
)
from calm.lesson_plan.session_plan import (
    CandidateKC,
    activities_of,
)


def _safe_markdown_text(value: object) -> str:
    text = str(value or "").strip()
    if not text:
        return "-"
    return text.replace("```", "'''")


def _append_labeled_value(lines: list[str], label: str, value: object) -> None:
    lines.extend([f"**{label}**  \n{_safe_markdown_text(value)}", ""])


def _append_labeled_values(lines: list[str], *pairs: tuple[str, object]) -> None:
    for label, value in pairs:
        _append_labeled_value(lines, label, value)


def _json_ready(value: object) -> object:
    if isinstance(value, BaseModel):
        return value.model_dump()
    if is_dataclass(value) and not isinstance(value, type):
        return asdict(value)
    if isinstance(value, dict):
        return {key: _json_ready(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_json_ready(item) for item in value]
    return value


def _object_list(value: object) -> list[object]:
    return cast(list[object], value) if isinstance(value, list) else []


def _string_list(value: object) -> list[str]:
    return [str(item) for item in _object_list(value)]


def _object_dict(value: object) -> dict[str, object] | None:
    if not isinstance(value, dict):
        return None
    return cast(dict[str, object], value)


def _append_json_block(lines: list[str], heading: str, value: object) -> None:
    lines.extend(
        [
            f"### {heading}",
            "",
            "```json",
            _safe_markdown_text(
                json.dumps(_json_ready(value), indent=2, ensure_ascii=False, default=str)
            ),
            "```",
            "",
        ]
    )


class DiagnosticLogWriter:
    def __init__(self, output_dir: Path) -> None:
        self.output_dir = output_dir

    def write(
        self,
        *,
        session: LessonGenerationSession,
        inputs: PreparedGenerationInputs,
        artifacts: GenerationArtifacts,
        draft: NormalizedLessonDraft,
        consistency_checks: list[str],
        session_plan: JsonObject,
    ) -> str:
        output_dir = self.output_dir
        output_dir.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%S%fZ")
        output_path = output_dir / f"{session.session_id}-{timestamp}.md"
        output_path.write_text(
            self.render(
                session=session,
                inputs=inputs,
                artifacts=artifacts,
                draft=draft,
                consistency_checks=consistency_checks,
                session_plan=session_plan,
            ),
            encoding="utf-8",
        )
        return str(output_path)

    def render(
        self,
        *,
        session: LessonGenerationSession,
        inputs: PreparedGenerationInputs,
        artifacts: GenerationArtifacts,
        draft: NormalizedLessonDraft,
        consistency_checks: list[str],
        session_plan: JsonObject,
    ) -> str:
        lines = ["# Lesson Plan Diagnostic", ""]
        self._append_inputs(lines, session, inputs)
        self._append_plan_basis(lines, inputs, artifacts)
        self._append_evidence(lines, inputs, artifacts)
        _append_json_block(lines, "Draft Core Steps", draft.core_steps)
        _append_json_block(lines, "Draft Global Steps", draft.global_steps)
        lines.extend(["## Consistency Checks", ""])
        lines.extend([*(f"- {check}" for check in consistency_checks or ["none"]), ""])
        self._append_final_plan(lines, session_plan)
        return "\n".join(lines).strip() + "\n"

    def _append_inputs(
        self, lines: list[str], session: LessonGenerationSession, inputs: PreparedGenerationInputs
    ) -> None:
        """The lesson scope, curriculum and textbook content the generation was given."""
        curriculum = inputs.curriculum
        lines.extend(["## Original Input", ""])
        _append_labeled_values(
            lines,
            ("Session ID", session.session_id),
            ("Subject", session.subject),
            ("Track", session.track),
            ("Grade", session.grade),
            ("Term", session.term),
            ("Week", session.week),
            ("Theme", session.theme),
            ("Topic", session.topic),
            ("Subtopic / Lesson Unit", session.subtopic),
            ("Duration Minutes", session.duration_minutes),
        )
        lines.extend(["## Original Curriculum Context", ""])
        _append_labeled_values(
            lines,
            ("Teacher Activities", "; ".join(curriculum.teacher_activities)),
            ("Student Activities", "; ".join(curriculum.student_activities)),
            ("Instructional Materials", "; ".join(curriculum.instructional_materials)),
            ("Entry Behaviour", "; ".join(curriculum.entry_behaviour)),
            ("Evaluation Guide", "; ".join(curriculum.evaluation_guide)),
        )
        _append_json_block(lines, "Curriculum Context JSON", curriculum)
        lines.extend(["## Original Curriculum Objectives", ""])
        for objective in inputs.curriculum_objectives:
            lines.extend([f"### {objective.curriculum_objective_id}", ""])
            _append_labeled_values(
                lines,
                ("Objective Text", objective.objective_text),
                ("Objective Order", objective.objective_order),
            )
        lines.extend(["## Original Subtopic Textbook Content", ""])
        for textbook_record in inputs.textbook_records:
            self._append_textbook_record(lines, textbook_record)

    def _append_plan_basis(
        self, lines: list[str], inputs: PreparedGenerationInputs, artifacts: GenerationArtifacts
    ) -> None:
        """The knowledge components, objectives and items the plan was drafted from."""
        record_map = {record.record_id: record for record in inputs.textbook_records}
        lines.extend(["## Intermediate Data", ""])
        _append_json_block(lines, "Candidate KC Plan JSON", artifacts.kc_plan)
        lines.extend(["## New Lesson Objectives", ""])
        for objective in artifacts.lesson_plan_objectives:
            lines.extend([f"### {objective.lesson_objective_id}", ""])
            _append_labeled_values(
                lines,
                ("Objective Text", objective.objective_text),
                ("KC Type", objective.kc_type),
                ("KC Focus", objective.kc_focus),
                ("Source Form", objective.source_form),
                ("Target Form", objective.target_form),
                ("Curriculum Objective ID", objective.curriculum_objective_id),
                ("Curriculum Objective Text", objective.curriculum_objective_text),
            )
        lines.extend(["## New Knowledge Components", ""])
        for candidate_kc in artifacts.resolved_kcs:
            self._append_kc(lines, candidate_kc, record_map)
        # Only the staged pipeline plans core steps; the no-linkage layer drafts without them.
        if isinstance(artifacts, LessonGenerationArtifacts):
            _append_json_block(
                lines,
                "Core Step Blueprints",
                [blueprint.model_dump() for blueprint in artifacts.core_step_blueprints],
            )
        if artifacts.assessment_items:
            lines.extend(["## Assessment Items", ""])
            _append_json_block(lines, "Assessment Items JSON", artifacts.assessment_items)

    def _append_evidence(
        self, lines: list[str], inputs: PreparedGenerationInputs, artifacts: GenerationArtifacts
    ) -> None:
        """Which textbook records each objective's steps draw on."""
        record_map = {record.record_id: record for record in inputs.textbook_records}
        lines.extend(["## Step Evidence Plans", ""])
        for lesson_objective_id, plan in artifacts.step_evidence_plans.items():
            lines.extend([f"### {lesson_objective_id}", ""])
            _append_labeled_values(
                lines,
                ("Selected Record IDs", ", ".join(plan.selected_record_ids)),
                ("Concept Record IDs", ", ".join(plan.concept_record_ids)),
                ("Modeling Record IDs", ", ".join(plan.modeling_record_ids)),
                ("Practice Record IDs", ", ".join(plan.practice_record_ids)),
                ("Visual Record IDs", ", ".join(plan.visual_record_ids)),
            )
            lines.extend(["**Evidence Records**", ""])
            for record_id in plan.selected_record_ids:
                if (record := record_map.get(record_id)) is not None:
                    self._append_textbook_record(lines, record, level="####")
        _append_json_block(lines, "Evidence Summaries", artifacts.evidence_summaries)

    def _append_final_plan(self, lines: list[str], session_plan: JsonObject) -> None:
        lines.extend(["## Final Output", ""])
        _append_json_block(lines, "Final Session Plan JSON", session_plan)
        lines.extend(["## Final Session Plan Steps", ""])
        for raw_step in _object_list(session_plan.get("steps")):
            step = _object_dict(raw_step)
            if step is None:
                continue
            lines.extend([f"### {step.get('step_id') or '-'}", "", "**Blocks**", ""])
            _append_labeled_values(
                lines,
                ("Step Kind", step.get("step_kind")),
                ("Instructional Type", step.get("instructional_type")),
                ("KC Type", step.get("kc_type")),
                ("Lesson Objective ID", step.get("lesson_objective_id")),
                ("Title", step.get("title")),
                ("Content", step.get("content")),
                ("Teacher Activities", "; ".join(activities_of(step, "teacher"))),
                ("Student Activities", "; ".join(activities_of(step, "student"))),
            )
            self._append_blocks(lines, _object_list(step.get("blocks")))

    def _append_textbook_record(
        self,
        lines: list[str],
        record: TextbookRecordPayload,
        *,
        level: str = "###",
    ) -> None:
        lines.extend([f"{level} {record.record_id}", ""])
        _append_labeled_value(lines, "Title", record.title)
        _append_labeled_value(lines, "Record Type", record.record_type)
        _append_labeled_value(lines, "Section Ref", record.section_ref)
        _append_labeled_value(lines, "Source HTML Path", record.source_html_path)
        _append_labeled_value(lines, "Source Anchor ID", record.source_anchor_id)
        lines.extend(
            [
                "**Content**",
                "",
                "```text",
                _safe_markdown_text(record.preferred_text()),
                "```",
                "",
            ]
        )

    def _append_kc(
        self,
        lines: list[str],
        candidate_kc: CandidateKC,
        record_map: dict[str, TextbookRecordPayload],
    ) -> None:
        lines.extend([f"### {candidate_kc.kc_id}", "", "**Supporting Records**", ""])
        _append_labeled_value(lines, "Objective Text", candidate_kc.objective_text)
        _append_labeled_value(lines, "KC Type", candidate_kc.kc_type)
        _append_labeled_value(lines, "KC Focus", candidate_kc.kc_focus)
        _append_labeled_value(lines, "Source Form", candidate_kc.source_form)
        _append_labeled_value(lines, "Target Form", candidate_kc.target_form)
        _append_labeled_value(
            lines,
            "Curriculum Objective ID",
            candidate_kc.curriculum_objective_id,
        )
        _append_labeled_value(lines, "Ordering Notes", candidate_kc.ordering_notes)
        for record_id in candidate_kc.supporting_record_ids:
            record = record_map.get(record_id)
            if record is not None:
                self._append_textbook_record(lines, record, level="####")

    def _append_blocks(self, lines: list[str], blocks: list[object]) -> None:
        for raw_block in blocks:
            block = _object_dict(raw_block)
            if block is None:
                continue
            lines.extend(
                [
                    f"#### {block.get('id') or '-'}",
                    "",
                    f"**Type**  \n{_safe_markdown_text(block.get('type'))}",
                    "",
                ]
            )
            block_type = block.get("type")
            if block_type == "explanation":
                lines.extend(["```text", _safe_markdown_text(block.get("content")), "```", ""])
                continue
            if block_type == "worked_example":
                lines.extend(
                    [
                        f"**Problem**  \n{_safe_markdown_text(block.get('problem'))}",
                        "",
                    ]
                )
                for index, raw_step in enumerate(_object_list(block.get("steps")), start=1):
                    worked_step = _object_dict(raw_step)
                    if worked_step is None:
                        continue
                    lines.extend(
                        [
                            f"**Worked Step {index}**  "
                            f"\n{_safe_markdown_text(worked_step.get('content'))}",
                            "",
                        ]
                    )
                lines.extend(
                    [
                        f"**Final Answer**  \n{_safe_markdown_text(block.get('final_answer'))}",
                        "",
                    ]
                )
                continue
            if block_type == "practice":
                lines.extend(
                    [
                        f"**Question**  \n{_safe_markdown_text(block.get('question'))}",
                        "",
                        f"**Answer**  \n{_safe_markdown_text(block.get('answer'))}",
                        "",
                        f"**Lesson Objective ID**  "
                        f"\n{_safe_markdown_text(block.get('lesson_objective_id'))}",
                        "",
                        f"**Hints**  "
                        f"\n{_safe_markdown_text('; '.join(_string_list(block.get('hints'))))}",
                        "",
                    ]
                )
                continue
            if block_type == "visual":
                lines.extend(
                    [
                        f"**Variant**  \n{_safe_markdown_text(block.get('variant'))}",
                        "",
                        f"**Caption**  \n{_safe_markdown_text(block.get('caption'))}",
                        "",
                        f"**Source Record ID**  "
                        f"\n{_safe_markdown_text(block.get('source_record_id'))}",
                        "",
                        f"**URL**  \n{_safe_markdown_text(block.get('url'))}",
                        "",
                    ]
                )
