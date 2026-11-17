"""The textbook's images are served from the copy the fetch brings, and nothing else is."""

from __future__ import annotations

from collections.abc import AsyncIterator
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.domains.expert_content.api import textbook_images

PNG = b"\x89PNG\r\n\x1a\nimage"


@pytest_asyncio.fixture
async def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[AsyncClient]:
    from app.main import app

    images = tmp_path / "images"
    images.mkdir()
    (images / "ebw-jss1-01-001.png").write_bytes(PNG)
    (tmp_path / "secret.png").write_bytes(b"not an image of the book")
    monkeypatch.setattr(textbook_images, "TEXTBOOK_IMAGES_DIR", images)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        yield http


@pytest.mark.asyncio
async def test_a_fetched_image_is_served_as_png_without_signing_in(client: AsyncClient) -> None:
    served = await client.get("/textbook-images/ebw-jss1-01-001.png")

    assert served.status_code == 200
    assert served.content == PNG
    assert served.headers["content-type"] == "image/png"
    assert served.headers["cache-control"] == "public, max-age=86400"


@pytest.mark.asyncio
async def test_an_image_the_fetch_did_not_bring_is_not_found_and_not_cached(
    client: AsyncClient,
) -> None:
    missing = await client.get("/textbook-images/ebw-jss1-12-093.png")

    assert missing.status_code == 404
    assert missing.headers["cache-control"] == "no-store"


@pytest.mark.asyncio
@pytest.mark.parametrize("name", ["..%2Fsecret.png", ".hidden.png", "ebw-jss1-01-001.svg"])
async def test_only_a_plain_png_name_inside_the_images_folder_is_served(
    client: AsyncClient, name: str
) -> None:
    refused = await client.get(f"/textbook-images/{name}")

    assert refused.status_code == 404
    assert b"not an image of the book" not in refused.content
