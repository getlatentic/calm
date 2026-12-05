import { expect, it } from "vitest";

import { openLink, settingsGroups } from "./settingsNav";

const groups = settingsGroups([{ id: "w1", name: "Ada's classes", role: "owner" }]);

it("lists the person's own pages, then each workspace", () => {
  expect(groups.map((group) => group.links.map((link) => link.label))).toEqual([
    ["Account", "Preferences"],
    ["Ada's classes"],
  ]);
});

it("marks the page open, a workspace's tab included", () => {
  expect(openLink(groups, "/app/settings/preferences")).toBe("/app/settings/preferences");
  expect(openLink(groups, "/app/settings/workspaces/w1/plugins")).toBe("/app/settings/workspaces/w1");
  expect(openLink(groups, "/app/lessons")).toBeNull();
});
