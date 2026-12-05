import { expect, it } from "vitest";

import { rowKind } from "./sidebarRow";

it("is disabled before anything else, even with a link", () => {
  expect(rowKind({ disabled: true, href: "/a" })).toEqual({ kind: "disabled" });
});

it("is a link when it has a page, and an action otherwise", () => {
  expect(rowKind({ href: "/a" })).toEqual({ kind: "link", href: "/a" });
  expect(rowKind({})).toEqual({ kind: "action" });
});
