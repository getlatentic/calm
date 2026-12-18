import { expect, it } from "vitest";

import { chatView, frameSession } from "./chatView";

it("shows the guest Home to a visitor, until their class opens here and its Home takes over", () => {
  expect(chatView("loading", false)).toEqual({ kind: "loading" });
  expect(chatView("signed-out", false)).toEqual({ kind: "guest" });
  expect(chatView("signed-out", true)).toEqual({ kind: "guest" });
  expect(chatView("signed-in", true)).toEqual({ kind: "class-home" });
});

it("gives someone signed in before they came their own Home", () => {
  expect(chatView("signed-in", false)).toEqual({ kind: "member" });
});

it("draws the frame's sidebar filling in until the class's own Home is there", () => {
  expect(frameSession({ kind: "guest" })).toBe("loading");
  expect(frameSession({ kind: "class-home" })).toBe("signed-in");
});
