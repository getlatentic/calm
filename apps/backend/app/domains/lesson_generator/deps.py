from functools import lru_cache

from app.domains.lesson_generator.agents.schema_validator import SchemaValidatorAgent
from app.domains.lesson_generator.services.generator import LessonPlanGenerator


@lru_cache(maxsize=1)
def get_lesson_plan_generator() -> LessonPlanGenerator:
    return LessonPlanGenerator()


@lru_cache(maxsize=1)
def get_schema_validator() -> SchemaValidatorAgent:
    return SchemaValidatorAgent()
