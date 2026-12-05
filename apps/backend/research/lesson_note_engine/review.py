"""Blind the two arms' notes for review: each step's pair in a random order, the key apart."""

from __future__ import annotations

import random

from calm.json_types import JsonObject

from research.json_shape import json_list, json_object, json_str

ARMS = ("current", "engine")


def blinded(lessons: list[JsonObject], seed: int) -> tuple[list[JsonObject], JsonObject]:
    """The review items and the key that says which arm wrote each item's first note."""
    order = random.Random(seed)
    items: list[JsonObject] = []
    key: JsonObject = {}
    for lesson in lessons:
        notes = json_object(lesson["notes"])
        for step_value in json_list(lesson["steps"]):
            step = json_object(step_value)
            step_id = json_str(step["step_id"])
            first, second = order.sample(list(ARMS), k=2)
            item_id = f"{lesson['plan_version_id']}:{step['step_id']}"
            items.append(
                {
                    "item_id": item_id,
                    "lesson": lesson["title"],
                    "step": step["title"],
                    "note_1": json_object(notes[first])[step_id],
                    "note_2": json_object(notes[second])[step_id],
                }
            )
            key[item_id] = {"note_1": first, "note_2": second}
    return items, key
