"""The user list says how a person signs in, never with what: an access code stays on the server."""

from __future__ import annotations

from app.domains.users.application.sign_in_method import sign_in_method


def test_each_kind_of_account_names_its_method_and_hides_any_secret() -> None:
    assert sign_in_method("google|1098765") == ("google", None)
    assert sign_in_method("learner|OBI-0838") == ("student_id", "OBI-0838")
    assert sign_in_method("key|teacher-1@seed.local") == ("access_code", None)
    #: Named by its old code, which no longer signs anyone in.
    assert sign_in_method("code|teacher-1") == ("none", None)
    assert sign_in_method("study|teacher") == ("none", None)
    assert sign_in_method("auth0|abc") == ("other", None)
