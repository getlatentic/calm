import { expect, it } from "vitest";

import { frameSession, teachView } from "./teachView";

it("shows the guest Home to a visitor, until their class opens here and its Home takes over", () => {
  expect(teachView("loading", false)).toEqual({ kind: "loading" });
  expect(teachView("signed-out", false)).toEqual({ kind: "guest" });
  expect(teachView("signed-out", true)).toEqual({ kind: "guest" });
  expect(teachView("signed-in", true)).toEqual({ kind: "class-home" });
});

it("sends someone signed in before they came to their own Home", () => {
  expect(teachView("signed-in", false)).toEqual({ kind: "leave" });
});

it("draws the frame's sidebar filling in until the class's own Home is there", () => {
  expect(frameSession({ kind: "guest" })).toBe("loading");
  expect(frameSession({ kind: "class-home" })).toBe("signed-in");
});
