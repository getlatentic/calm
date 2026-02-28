from app.db.metadata import target_metadata


def test_metadata_has_core_tables():
    tables = set(target_metadata.tables.keys())
    assert "curriculum_topics" in tables
    assert "curriculum_subtopics" in tables
    assert "class_sessions" in tables
    assert "lesson_plans" in tables
    assert "plan_versions" in tables
    assert "reference_materials" in tables
    assert "events" in tables
