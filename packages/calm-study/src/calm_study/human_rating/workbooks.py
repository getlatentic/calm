"""Sheets of the allocation and results workbooks, opened read-only."""

from __future__ import annotations

from openpyxl.workbook.workbook import Workbook
from openpyxl.worksheet._read_only import ReadOnlyWorksheet


def read_only_sheet(book: Workbook, title: str) -> ReadOnlyWorksheet:
    """The named sheet of a workbook loaded with ``read_only=True``."""
    sheet = book[title]
    if not isinstance(sheet, ReadOnlyWorksheet):
        raise TypeError(f"{title!r} is not a worksheet of a read-only workbook")
    return sheet
