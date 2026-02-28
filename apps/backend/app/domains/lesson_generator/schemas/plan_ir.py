from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ContentBase(BaseModel):
    id: str = Field(..., description="Unique identifier for React keys.")
    type: Literal["explanation", "visual", "worked_example", "practice"]


class ExplanationBlock(ContentBase):
    type: Literal["explanation"]
    content: str = Field(..., description="Markdown explanation text.")


class VisualBlock(ContentBase):
    type: Literal["visual"]
    variant: Literal["image", "diagram_clock", "diagram_number_line"]
    caption: str | None = None
    url: str | None = None
    data: dict | None = None


class WorkedExampleStep(BaseModel):
    label: str = Field(..., description="Step label (e.g., 'Step 1').")
    content: str = Field(..., description="Markdown content for the step.")


class WorkedExampleBlock(ContentBase):
    type: Literal["worked_example"]
    problem: str = Field(..., description="The problem statement.")
    steps: list[WorkedExampleStep]
    final_answer: str


class PracticeBlock(ContentBase):
    type: Literal["practice"]
    question: str = Field(..., description="The practice question.")
    answer: str = Field(..., description="The correct answer (hidden initially).")
    hints: list[str] | None = None


ContentBlock = ExplanationBlock | VisualBlock | WorkedExampleBlock | PracticeBlock


class PlanStep(BaseModel):
    step_id: str = Field(..., min_length=1, description="Unique identifier for the step.")
    type: Literal["explain", "example", "practice", "check", "review"] = Field(
        ..., description="Step category for sequencing and rendering."
    )
    title: str = Field(..., min_length=1, description="Short label for the step.")
    content: str = Field(
        ..., min_length=1, description="Summary or fallback text content."
    )
    items: list[ContentBlock] = Field(
        default_factory=list, description="Structured content blocks."
    )
    estimated_minutes: int = Field(..., ge=1, description="Estimated time for the step in minutes.")


class PlanAssessment(BaseModel):
    question: str = Field(..., min_length=1, description="Assessment prompt or question.")
    answer: str = Field(..., min_length=1, description="Expected answer or solution.")
    rubric: str | None = Field(
        default=None,
        description="Optional scoring guidance for the assessment.",
    )


class PlanIR(BaseModel):
    plan_id: str = Field(..., min_length=1, description="Unique identifier for the plan.")
    session_id: str = Field(..., min_length=1, description="Curriculum session identifier.")
    subject: str = Field(..., min_length=1, description="Subject name for the lesson.")
    track: str = Field(..., min_length=1, description="Track or stream within the subject.")
    grade: str = Field(..., min_length=1, description="Grade level.")
    term: str = Field(..., min_length=1, description="Academic term name.")
    week: int = Field(..., ge=1, description="Week number in the term.")
    topic: str = Field(..., min_length=1, description="Curriculum topic title.")
    subtopic: str = Field(..., min_length=1, description="Curriculum subtopic title.")
    objectives: list[str] = Field(
        ..., min_length=1, description="Session learning objectives."
    )
    misconceptions: list[str] | None = Field(
        default=None,
        description="Common misconceptions to address during instruction.",
    )
    steps: list[PlanStep] = Field(
        ..., min_length=1, description="Sequenced instructional steps."
    )
    assessments: list[PlanAssessment] | None = Field(
        default=None,
        description="Optional checks or assessments aligned to objectives.",
    )


class PlanIRContent(BaseModel):
    objectives: list[str] = Field(
        ..., min_length=1, description="Session learning objectives."
    )
    misconceptions: list[str] | None = Field(
        default=None,
        description="Common misconceptions to address during instruction.",
    )
    steps: list[PlanStep] = Field(
        ..., min_length=1, description="Sequenced instructional steps."
    )
    assessments: list[PlanAssessment] | None = Field(
        default=None,
        description="Optional checks or assessments aligned to objectives.",
    )
