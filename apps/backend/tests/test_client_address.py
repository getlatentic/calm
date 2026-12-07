"""Rate limits count the person behind nginx, never an address the caller chose."""

from __future__ import annotations

from starlette.requests import Request

from app.shared.client_address import client_address


def _request(peer: str, real_ip: str | None) -> Request:
    headers = [(b"x-real-ip", real_ip.encode())] if real_ip else []
    return Request({"type": "http", "client": (peer, 1234), "headers": headers})


def test_nginxs_address_is_used_for_a_request_through_it() -> None:
    assert client_address(_request("127.0.0.1", "203.0.113.7")) == "203.0.113.7"


def test_a_header_from_anyone_else_is_ignored() -> None:
    assert client_address(_request("198.51.100.4", "203.0.113.7")) == "198.51.100.4"


def test_a_direct_local_request_is_counted_as_local() -> None:
    assert client_address(_request("127.0.0.1", None)) == "127.0.0.1"
