from __future__ import annotations

import json
import os
import re
import uuid
from typing import Any, Literal

import dspy
from pydantic import BaseModel, Field


from app.domains.lesson_generator.schemas.plan_ir import ContentBlock, ExplanationBlock, VisualBlock, WorkedExampleBlock, PracticeBlock

class PackItemOutput(BaseModel):
    items: list[ContentBlock] = Field(
        ...,
        min_length=1,
        description="List of structured content blocks (explanation, visual, worked_example, practice).",
    )



class StepContext(BaseModel):
    type: str | None
    title: str | None
    content: str | None
    estimated_minutes: int | None


class LessonConstraints(BaseModel):
    subject: str | None
    grade: str | None
    term: str | None
    week: int | None
    topic: str | None
    subtopic: str | None
    language_level: str | None
    pace_preference: str | None
    time_budget_minutes: int | None


class StudentProfileInput(BaseModel):
    name: str | None = None
    interests: list[str] | None = None
    struggle_areas: list[str] | None = None
    learning_style: str | None = None


class GeneratePackItemsSignature(dspy.Signature):
    """Generate rich, personalized, and interactive learner-facing items for a plan step.

    You are an expert tutor who writes engaging content.
    Do NOT just copy the lesson plan.
    GENERATE new explanations, analogies, and examples that fit the student's context.
    """

    step_context: StepContext = dspy.InputField(desc="Details of the specific plan step.")
    objectives: list[str] = dspy.InputField(desc="List of learning objectives.")
    constraints: LessonConstraints = dspy.InputField(desc="Curriculum and constraint context.")
    student_profile: StudentProfileInput = dspy.InputField(
        desc="Student personalization context.",
        default=StudentProfileInput(),
    )
    
    # With typed predictors, we return the model directly
    output: PackItemOutput = dspy.OutputField(
        desc=(
            "Structure containing a list of learner-facing content blocks. "
            "1. 'explanation': Concept teaching. Markdown supported. Content MUST NOT be empty. "
            "   - for LaTeX equations, use single backslash for standard LaTeX (e.g. `\\frac{1}{2}`). "
            "   - do NOT double-escape newlines. "
            "2. 'worked_example': Step-by-step solution. "
            "3. 'practice': Interactive question. "
            "   - 'question': The problem text (Markdown supported). CRITICAL: MUST NOT BE EMPTY. "
            "   - 'answer': The correct answer (hidden). CRITICAL: MUST NOT BE EMPTY. "
            "   - 'hints': Optional list of strings. "
            "4. 'visual': Diagrams or images. "
            "IMPORTANT: Return VALID JSON. Ensure all required fields are present."
        )
    )


class ItemWriterAgent:
    """LLM-driven item writer for learner-ready packs."""

    def __init__(self) -> None:
        model_name = os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")
        self.model_name = model_name
        self.lm = dspy.LM(model=model_name)
        # ChainOfThought with typed signature automatically handles JSON parsing
        self.predict = dspy.ChainOfThought(GeneratePackItemsSignature)

    def _new_item_id(self, prefix: str) -> str:
        return f"{prefix}-{uuid.uuid4().hex[:8]}"

    def _clean_latex(self, text: str) -> str:
        """Clean LaTeX escaping issues in generated content."""
        if not text:
            return text
        # Fix double-escaped backslashes
        import re
        text = re.sub(r'\\\\', r'\\', text)
        return text

    async def write_items(
        self,
        step: dict[str, Any],
        objectives: list[str],
        context: dict[str, Any],
        student_profile: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:

        step_idx = step.get("step_id", "unknown")
        # Ensure step type is a valid string
        step_type = str(step.get("type", "unknown"))
        
        step_context = json.dumps(
            {
                "step_id": step_idx,
                "type": step_type,
                "title": step.get("title"),
                "content": step.get("content"),  # Provide summary/fallback
            },
            indent=2,
        )

        # The original code had these lines, but the provided diff removes them
        # step_context = StepContext(
        #     type=step.get("type"),
        #     title=step.get("title"),
        #     content=step.get("content"),
        #     estimated_minutes=step.get("estimated_minutes"),
        # )
        
        # prompt_constraints = LessonConstraints(
        #     subject=context.get("subject"),
        #     grade=context.get("grade"),
        #     term=context.get("term"),
        #     week=context.get("week"),
        #     topic=context.get("topic"),
        #     subtopic=context.get("subtopic"),
        #     language_level=context.get("language_level"),
        #     pace_preference=context.get("pace_preference"),
        #     time_budget_minutes=context.get("time_budget_minutes"),
        # )

        # Build student profile input (default to empty if not provided)
        profile_data = student_profile or {}
        profile_input = json.dumps({
            "name": profile_data.get("name"),
            "interests": profile_data.get("interests"),
            "struggle_areas": profile_data.get("struggle_areas"),
            "learning_style": profile_data.get("learning_style"),
        }, indent=2)

        with dspy.settings.context(lm=self.lm):
            result = await self.predict.acall(
                step_context=step_context,
                objectives=json.dumps(objectives, indent=2),
                constraints=json.dumps(context, indent=2),
                student_profile=profile_input,
            )

        output: PackItemOutput = result.output
        if not output or not output.items:
            # Fallback handled by Pydantic validation usually, but good to be safe
            raise ValueError("item_writer_empty_output")

        response: list[dict[str, Any]] = []
        for index, item in enumerate(output.items):
            # Convert Pydantic model to dict
            item_payload = item.model_dump()
            
            # Clean LaTeX in string fields
            if "content" in item_payload:
                item_payload["content"] = self._clean_latex(item_payload["content"])
            if "markdown" in item_payload:
                item_payload["markdown"] = self._clean_latex(item_payload["markdown"])
            if "question" in item_payload:
                item_payload["question"] = self._clean_latex(item_payload["question"])
            if "answer" in item_payload:
                item_payload["answer"] = self._clean_latex(item_payload["answer"])
            if "problem" in item_payload:
                item_payload["problem"] = self._clean_latex(item_payload["problem"])
            if "final_answer" in item_payload:
                item_payload["final_answer"] = self._clean_latex(item_payload["final_answer"])
            if "steps" in item_payload and isinstance(item_payload["steps"], list):
                for s in item_payload["steps"]:
                    if isinstance(s, dict) and "content" in s:
                        s["content"] = self._clean_latex(s["content"])

            # Ensure we use 'id' to match ContentBlock schema between frontend/backend
            if "id" in item_payload:
                item_payload["id"] = item_payload.pop("id")
            else:
                item_payload["id"] = self._new_item_id(item.type[:4].upper())
            
            if index == 0 and step.get("title"):
                 item_payload["metadata"] = {"title": step.get("title")}
            
            response.append(item_payload)

        return response
