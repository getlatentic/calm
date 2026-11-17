"""GET one of the textbook's images, from the copy fetched with the textbook.

Public, as the drawings are: an ``<img>`` cannot carry the header the API authenticates with,
and the textbook is openly licensed. Only a plain PNG file name in the images folder is served.
"""

from __future__ import annotations

import re

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.config import TEXTBOOK_IMAGES_DIR

router = APIRouter(prefix="/textbook-images", tags=["expert-content"])

_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*\.png$")
_SERVED = {"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"}


@router.get("/{name}", response_class=FileResponse)
async def textbook_image(name: str) -> FileResponse:
    """The image; 404 if the name is not a plain PNG name or the fetch did not bring it."""
    path = TEXTBOOK_IMAGES_DIR / name
    if not _NAME.match(name) or not path.is_file():
        raise HTTPException(status_code=404, headers={"Cache-Control": "no-store"})
    return FileResponse(path, media_type="image/png", headers=_SERVED)
