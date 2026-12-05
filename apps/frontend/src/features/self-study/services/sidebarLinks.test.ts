import { expect, it } from "vitest";

import { sidebarLinks } from "./sidebarLinks";

const sessions = [
  { session_id: "a", title: "A" },
  { session_id: "b", title: "B" },
];

it("marks the open session as current, and home only when none is open", () => {
  const open = sidebarLinks(sessions, "b");
  expect(open.homeCurrent).toBe(false);
  expect(open.sessions.map((link) => link.current)).toEqual([false, true]);
  expect(sidebarLinks(sessions, undefined).homeCurrent).toBe(true);
});
