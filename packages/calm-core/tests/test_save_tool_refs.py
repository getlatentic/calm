"""Only the app's own server stores a finished draft, with one tool for each spec."""

from __future__ import annotations

import pytest

from calm.specification.mcp_refs import McpServerRef, McpServerRefError


def test_the_own_server_names_the_one_tool_that_saves() -> None:
    ref = McpServerRef("lpcg", "/mcp", (), checks=("check_class_test",), saves=("save_class_test",))

    assert McpServerRef.from_record(ref.to_record()) == ref
    assert ref.to_record()["saves"] == ["save_class_test"]


def test_a_server_elsewhere_does_not_save() -> None:
    with pytest.raises(McpServerRefError, match="only the app's own server saves"):
        McpServerRef("store", "https://store.example.org/mcp", (), saves=("save_it",))


def test_a_server_saves_with_one_tool() -> None:
    with pytest.raises(McpServerRefError, match="with one tool"):
        McpServerRef("lpcg", "/mcp", (), saves=("save_a", "save_b"))
