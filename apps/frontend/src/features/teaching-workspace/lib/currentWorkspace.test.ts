import { describe, expect, it } from "vitest";

import type { TeachingWorkspace } from "../types";

import { currentWorkspaceOf, selectedWorkspaceId } from "./currentWorkspace";

const workspace = (id: string, is_primary = false) => ({ id, is_primary }) as unknown as TeachingWorkspace;
const listed = [workspace("a"), workspace("b", true), workspace("c")];

describe("selectedWorkspaceId", () => {
  it("prefers this person's pick over the class they last used", () => {
    expect(selectedWorkspaceId({ userId: "u1", workspaceId: "c" }, "u1", "a")).toBe("c");
  });

  it("ignores a pick made by someone who was signed in before", () => {
    expect(selectedWorkspaceId({ userId: "u1", workspaceId: "c" }, "u2", "a")).toBe("a");
    expect(selectedWorkspaceId(null, "u2", null)).toBeNull();
  });
});

describe("currentWorkspaceOf", () => {
  it("opens the selected class", () => {
    expect(currentWorkspaceOf(listed, "c")?.id).toBe("c");
  });

  it("falls back to the primary class, then the first", () => {
    expect(currentWorkspaceOf(listed, "gone")?.id).toBe("b");
    expect(currentWorkspaceOf([workspace("a"), workspace("c")], null)?.id).toBe("a");
  });

  it("has none when there are no classes", () => {
    expect(currentWorkspaceOf([], null)).toBeNull();
  });
});
