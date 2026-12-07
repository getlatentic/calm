"""Whose account a user manager may change: never one with a role above their own."""

from __future__ import annotations

# The researcher owns the experiments; an admin runs user management without them.
_RANK = {"research_manager": 2, "admin": 1}


def may_manage(manager_role: str, role: str) -> bool:
    """Whether a ``manager_role`` user may create, promote to, or reset an account of ``role``."""
    return _RANK.get(role, 0) <= _RANK.get(manager_role, 0)
