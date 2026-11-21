import { expect, it } from "vitest";

import { isChatPath, lessonChatPath } from "./chatPaths";

it("a lesson's chat path is a chat path; the lesson's other pages are not", () => {
  expect(isChatPath(lessonChatPath("L-1"))).toBe(true);
  expect(isChatPath("/app/lessons/L-1")).toBe(false);
  expect(isChatPath("/app/lessons/L-1/plan")).toBe(false);
  expect(isChatPath("/app/lessons")).toBe(false);
});
