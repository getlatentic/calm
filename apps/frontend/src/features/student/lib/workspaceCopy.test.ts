import { describe, expect, it } from "vitest";

import { toDoCount, toDoTabLabel, workspaceHeading } from "./workspaceCopy";

describe("workspaceHeading", () => {
  it("is the plain heading after the first visit", () => {
    expect(workspaceHeading(false, "Ada", "JSS1").title).toBe("Your lessons");
  });

  it("welcomes by name and class on the first visit", () => {
    expect(workspaceHeading(true, "Ada", "JSS1")).toEqual({
      title: "Welcome, Ada",
      lede: "You're in JSS1. After each lesson you take a short test, then get a revision note made for you.",
    });
    expect(workspaceHeading(true, null, null)).toEqual({
      title: "Welcome",
      lede: "After each lesson you take a short test, then get a revision note made for you.",
    });
  });
});

describe("to do count", () => {
  it("counts the lesson to act on plus the notes", () => {
    expect(toDoCount(true, 2)).toBe(3);
    expect(toDoCount(false, 0)).toBe(0);
  });

  it("shows the count only when there is something to do", () => {
    expect(toDoTabLabel(3)).toBe("To do (3)");
    expect(toDoTabLabel(0)).toBe("To do");
  });
});
