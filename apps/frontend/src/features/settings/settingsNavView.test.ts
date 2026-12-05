import { expect, it } from "vitest";

import { navGroupsView } from "./settingsNavView";

const groups = [
  {
    links: [
      { href: "/s/account", label: "Account" },
      { href: "/s/preferences", label: "Preferences" },
    ],
  },
  { heading: "Workspaces", links: [{ href: "/s/workspaces/1", label: "One" }] },
];

it("keys groups by heading, else by position, and opens the link the path is under", () => {
  const view = navGroupsView(groups, "/s/workspaces/1/members");
  expect(view.map((group) => group.key)).toEqual(["0", "Workspaces"]);
  expect(view.flatMap((group) => group.links.filter((link) => link.open).map((link) => link.label))).toEqual(["One"]);
});

it("opens nothing when the path matches no link", () => {
  expect(
    navGroupsView(groups, "/elsewhere")
      .flatMap((group) => group.links)
      .some((link) => link.open),
  ).toBe(false);
});
