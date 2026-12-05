import { describe, expect, it } from "vitest";

import type { WorkspacePlugin } from "./api";

import { pluginName, pluginRowFacts } from "./pluginsModel";

const plugin = (over: Partial<WorkspacePlugin>): WorkspacePlugin =>
  ({ folder: "quiz", adds: [], description: "d", added: false, ...over }) as WorkspacePlugin;

describe("pluginRowFacts", () => {
  it("offers Add for a plugin not yet added", () => {
    expect(pluginRowFacts(plugin({}), null)).toMatchObject({
      actionLabel: "Add",
      actionVariant: "outline",
      actionAria: "Add quiz",
      statusLabel: "Not added",
      isChanging: false,
      isLocked: false,
      addOnToggle: true,
    });
  });

  it("offers Remove for an added plugin", () => {
    expect(pluginRowFacts(plugin({ added: true, adds: ["Quiz", "Poll"] }), null)).toMatchObject({
      actionLabel: "Remove",
      actionVariant: "ghost",
      actionAria: "Remove Quiz, Poll",
      statusLabel: "Added",
      addOnToggle: false,
    });
  });

  it("locks every row while one changes, and marks that one", () => {
    expect(pluginRowFacts(plugin({}), "quiz")).toMatchObject({ isChanging: true, isLocked: true });
    expect(pluginRowFacts(plugin({}), "other")).toMatchObject({ isChanging: false, isLocked: true });
  });

  it("names a plugin by what it adds, else its folder", () => {
    expect(pluginName(plugin({}))).toBe("quiz");
  });
});
