"""Every route asks who is calling, unless it is listed here as open on purpose.

A route is guarded when it depends on ``requires(...)`` or on the resolved actor. The open
ones are catalogues and public metadata, health, drawings and client telemetry; none
returns a person's work, and none writes except the telemetry event.
"""

from __future__ import annotations

from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute

from app.main import app

OPEN_ON_PURPOSE: dict[tuple[str, str], str] = {
    ("GET", "/"): "service banner",
    ("GET", "/health"): "liveness probe",
    ("GET", "/figures/{figure_id}.svg"): "content-addressed drawings, public by design",
    ("GET", "/textbook-images/{name}"): "the openly licensed textbook's images, for <img>",
    ("GET", "/artefacts/textbook-records/{record_id}"): "the openly licensed textbook's text",
    ("GET", "/study/stories"): "the published study's lessons",
    ("GET", "/self-study/topics"): "the published lessons open for self-study",
    (
        "POST",
        "/self-study/guests",
    ): "a visitor gets a guest token to study with, slowed per address",
    ("GET", "/evaluation/study-ratings/instrument"): "the published rating instrument",
    ("GET", "/evaluation/study-ratings/tally"): "counts of the published study's ratings",
    ("GET", "/auth/oidc/google/start"): "signing in is how a visitor gets a session",
    (
        "GET",
        "/auth/oidc/google/callback",
    ): "Google sends the visitor back here to finish signing in",
    ("POST", "/auth/oidc/handoff"): "trades a one-time sign-in code for a session",
    ("POST", "/auth/learner"): "a learner signs in with their student ID to get a session",
    (
        "POST",
        "/auth/guest-teacher",
    ): "the guest link opens a day's class, limited per address and per day",
    (
        "GET",
        "/auth/guest-teacher/class",
    ): "the template class every guest is given: catalogue data, no one's work",
    ("POST", "/auth/sign-out"): "ends only the session its own bearer token names",
    ("POST", "/events"): "client telemetry",
    ("GET", "/evaluation/meta"): "study title and institution",
    ("GET", "/experiments/research-defaults"): "default study settings",
    ("GET", "/curriculum/topics"): "the syllabus catalogue",
    ("GET", "/curriculum/sessions"): "the syllabus catalogue",
    ("GET", "/school/subject-offerings"): "onboarding catalogue",
    ("GET", "/assessments/exit-assessment/status"): "created and released flags only",
    ("GET", "/content/{content_id}/chats/{chat_id}/events"): "checked inside the handler",
    ("GET", "/lessons/{lesson_id}/chats/{chat_id}/events"): "checked inside the handler",
    ("GET", "/content/files/{content_id}"): "a signed link that ends in minutes",
}


def _calls(dependant: Dependant) -> list[str]:
    names = [getattr(dependant.call, "__qualname__", "")]
    for child in dependant.dependencies:
        names += _calls(child)
    return names


def _guarded(route: APIRoute) -> bool:
    return any(
        name.startswith(("requires.", "get_actor", "require_", "actor_for"))
        for name in _calls(route.dependant)
    )


def test_no_route_is_open_by_accident() -> None:
    open_routes = {
        (method, route.path)
        for route in app.routes
        if isinstance(route, APIRoute) and not _guarded(route)
        for method in route.methods - {"HEAD", "OPTIONS"}
    }
    assert open_routes - OPEN_ON_PURPOSE.keys() == set()


def test_nothing_on_the_open_list_is_guarded_or_gone() -> None:
    guarded_or_absent = set(OPEN_ON_PURPOSE) - {
        (method, route.path)
        for route in app.routes
        if isinstance(route, APIRoute) and not _guarded(route)
        for method in route.methods
    }
    assert guarded_or_absent == set()
