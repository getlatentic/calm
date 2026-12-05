// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";

import { clearHeld, dropHeld, heldAsOne, holdMessage, readHeld } from "./heldMessages";

afterEach(() => window.sessionStorage.clear());

it("holds each message in order for the lesson, and clears them", () => {
  expect(readHeld("l1")).toEqual([]);
  holdMessage("l1", "Make it shorter");
  expect(holdMessage("l1", "Add a group activity")).toEqual(["Make it shorter", "Add a group activity"]);
  expect(readHeld("l2")).toEqual([]);
  expect(heldAsOne(readHeld("l1"))).toBe("Make it shorter\n\nAdd a group activity");
  clearHeld("l1");
  expect(readHeld("l1")).toEqual([]);
});

it("reads nothing from a broken entry", () => {
  window.sessionStorage.setItem("calm.chat.l1.held", "{not json");
  expect(readHeld("l1")).toEqual([]);
});

it("a material's chat holds its messages apart from the plan chat's", () => {
  holdMessage("l1", "Fewer slides", "slide-deck");
  expect(readHeld("l1")).toEqual([]);
  expect(readHeld("l1", "slide-deck")).toEqual(["Fewer slides"]);
});

it("takes back one held message and keeps the rest", () => {
  holdMessage("l1", "one");
  holdMessage("l1", "two");
  expect(dropHeld("l1", 0)).toEqual(["two"]);
  expect(readHeld("l1")).toEqual(["two"]);
  expect(dropHeld("l1", 0)).toEqual([]);
  expect(window.sessionStorage.getItem("calm.chat.l1.held")).toBeNull();
});
