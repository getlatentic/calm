"""A teacher of a class adds a learner, who signs in with their student ID.

The learner starts with their surname as the password and changes it before anything else;
wrong passwords in a row lock the sign-in. Through the real routes and database; only the
teacher's own sign-in and the policy store are stood in for.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from tests.learner_sign_in_world import add_learner, bearer, sign_in_as, teacher_actor

SUBMISSIONS = "/assessments/exit-assessment/submissions"


@pytest.mark.asyncio
async def test_a_learner_signs_in_with_their_student_id_and_changes_the_surname_password(
    learner_world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = learner_world
    added = await add_learner(http, places)
    assert added.status_code == 201, added.text
    card = added.json()
    assert card["full_name"] == "Tunde Obi"
    assert card["username"].startswith("OBI-") and len(card["username"]) == 8
    assert card["password"] == "obi"

    caller.actor = None
    signed = await sign_in_as(http, card["username"].lower(), "obi")
    assert signed.status_code == 200, signed.text
    assert signed.json()["must_change"] is True
    learner = bearer(signed.json()["session_token"])
    me = (await http.get("/auth/me", headers=learner)).json()
    assert (me["role"], me["student_id"], me["password_change_required"]) == (
        "student",
        card["learner_id"],
        True,
    )
    blocked = await http.get(SUBMISSIONS, headers=learner)
    assert (blocked.status_code, blocked.json()["detail"]) == (403, "Change your password first.")

    too_short = await http.post(
        "/auth/learner/password", json={"current": "obi", "new": "abc"}, headers=learner
    )
    kept = await http.post(
        "/auth/learner/password", json={"current": "obi", "new": "obi"}, headers=learner
    )
    changed = await http.post(
        "/auth/learner/password", json={"current": "obi", "new": "sunflower7"}, headers=learner
    )
    assert (too_short.status_code, kept.status_code, changed.status_code) == (422, 422, 204)
    assert (await http.get(SUBMISSIONS, headers=learner)).status_code == 200
    assert (await sign_in_as(http, card["username"], "obi")).status_code == 401
    assert (await sign_in_as(http, card["username"], "sunflower7")).json()["must_change"] is False


@pytest.mark.asyncio
async def test_wrong_passwords_lock_the_sign_in_and_a_reset_brings_back_the_surname(
    learner_world,  # type: ignore[no-untyped-def]
    db: AsyncSession,
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places, "Kemi", "Adeyemi-Bello")).json()
    assert card["username"].startswith("ADE-") and card["password"] == "adeyemi-bello"
    caller.actor = None

    tries = [(await sign_in_as(http, card["username"], "wrong")).status_code for _ in range(5)]
    locked = await sign_in_as(http, card["username"], card["password"])

    assert tries == [401] * 5
    assert locked.status_code == 429 and "Try again in" in locked.json()["detail"]
    unknown = await sign_in_as(http, "NOB-0000", "x")
    assert (unknown.status_code, unknown.json()["detail"]) == (
        401,
        "That student ID and password do not match.",
    )

    caller.actor = teacher_actor(places["ada"])  # type: ignore[arg-type]
    reset = await http.post(f"/learners/{card['learner_id']}/sign-in")
    assert reset.status_code == 200, reset.text
    assert (reset.json()["username"], reset.json()["password"]) == (
        card["username"],
        "adeyemi-bello",
    )
    caller.actor = None
    again = await sign_in_as(http, card["username"], "adeyemi-bello")
    assert again.status_code == 200 and again.json()["must_change"] is True


@pytest.mark.asyncio
async def test_only_a_teacher_of_the_class_adds_lists_or_resets_its_learners(
    learner_world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places)).json()
    listed = (await http.get(f"/classes/{places['gold']}/sign-ins")).json()
    assert [
        (r["full_name"], r["username"], r["must_change"], r["starting_password"]) for r in listed
    ] == [("Tunde Obi", card["username"], True, "obi")]

    caller.actor = teacher_actor(places["chidi"])  # type: ignore[arg-type]
    refused = {
        "add": await add_learner(http, places, "Ngozi", "Eze"),
        "list": await http.get(f"/classes/{places['gold']}/sign-ins"),
        "reset": await http.post(f"/learners/{card['learner_id']}/sign-in"),
    }
    caller.actor = teacher_actor(places["bisi"])  # type: ignore[arg-type]
    refused["no surname"] = await add_learner(http, places, "Ngozi", "  ")
    refused["no such class"] = await http.post(
        f"/classes/{uuid.uuid4()}/learners", json={"first_name": "A", "surname": "B"}
    )

    assert {why: r.status_code for why, r in refused.items()} == {
        "add": 403,
        "list": 403,
        "reset": 403,
        "no surname": 422,
        "no such class": 403,
    }


@pytest.mark.asyncio
async def test_a_teacher_lists_and_reads_only_the_learners_of_their_own_workspaces(
    learner_world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places)).json()

    own = await http.get("/learners")
    caller.actor = teacher_actor(places["chidi"])  # type: ignore[arg-type]
    other = await http.get("/learners")
    other_read = await http.get(f"/learners/{card['learner_id']}")

    assert [row["sign_in_id"] for row in own.json()["items"]] == [card["username"]]
    assert other.json()["items"] == []
    assert other_read.status_code == 404
