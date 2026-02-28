from app.main import app


def test_health_endpoint_exists():
    assert any(route.path == "/health" for route in app.routes)


def test_root_endpoint_exists():
    assert any(route.path == "/" for route in app.routes)


def test_events_endpoint_exists():
    assert any(route.path == "/events" for route in app.routes)


def test_plans_endpoint_exists():
    assert any(route.path == "/plans/generate" for route in app.routes)


def test_plans_approve_endpoint_exists():
    assert any(route.path == "/plans/approve" for route in app.routes)
