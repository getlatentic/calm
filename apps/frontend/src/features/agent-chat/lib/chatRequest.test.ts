// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";

import { markStarted, readAsk, rememberAsk } from "./chatRequest";

beforeEach(() => sessionStorage.clear());

it("keeps her words, and asks to start the draft once", () => {
  rememberAsk("L-1", "A lesson on rounding");
  expect(readAsk("L-1")).toEqual({ text: "A lesson on rounding", start: true });

  markStarted("L-1");
  expect(readAsk("L-1")).toEqual({ text: "A lesson on rounding", start: false });
  expect(readAsk("L-2")).toBeNull();
});

it("ignores what it cannot read", () => {
  sessionStorage.setItem("calm.chat.L-1", "{not json");
  expect(readAsk("L-1")).toBeNull();
});

it("a material's chat keeps its ask apart from the lesson's plan chat", () => {
  rememberAsk("L-1", "Slides for fractions", "slide-deck");
  expect(readAsk("L-1")).toBeNull();
  expect(readAsk("L-1", "slide-deck")).toEqual({ text: "Slides for fractions", start: true });
  markStarted("L-1", "slide-deck");
  expect(readAsk("L-1", "slide-deck")?.start).toBe(false);
});
