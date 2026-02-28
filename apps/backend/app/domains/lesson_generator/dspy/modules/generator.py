import dspy

from app.domains.lesson_generator.dspy.signatures.generate_plan import GenerateLessonPlanSignature


class LessonPlanGeneratorModule(dspy.Module):
    def __init__(self):
        super().__init__()
        self.predict = dspy.Predict(GenerateLessonPlanSignature)

    def forward(
        self,
        session_context: str,
        curriculum_context: str,
        reference_context: str,
        constraints: str,
        schema_hint: str,
    ):
        return self.predict(
            session_context=session_context,
            curriculum_context=curriculum_context,
            reference_context=reference_context,
            constraints=constraints,
            schema_hint=schema_hint,
        )

    async def aforward(
        self,
        session_context: str,
        curriculum_context: str,
        reference_context: str,
        constraints: str,
        schema_hint: str,
    ):
        return await self.predict.acall(
            session_context=session_context,
            curriculum_context=curriculum_context,
            reference_context=reference_context,
            constraints=constraints,
            schema_hint=schema_hint,
        )
