import { expect, it } from "vitest";

import { recentChatsGroup } from "./sidebarGroups";

const rows = [
  {
    key: "a",
    title: "Slides for Monday",
    lesson: "Fractions",
    detail: "Fractions · 2 h ago",
    href: "/app/lessons/l1/chats/a",
  },
  { key: "b", title: "Class test", lesson: "Decimals", detail: "Decimals · now", href: "/app/lessons/l2/chats/b" },
];

it("lists each recent chat as a row that opens it, the open one marked", () => {
  const group = recentChatsGroup(rows, "/app/lessons/l2/chats/b");
  expect(group?.heading).toBe("Recent chats");
  expect(group?.items.map((item) => [item.label, item.href, item.active])).toEqual([
    ["Slides for Monday · Fractions", "/app/lessons/l1/chats/a", false],
    ["Class test · Decimals", "/app/lessons/l2/chats/b", true],
  ]);
});

it("has no group before there is a chat", () => {
  expect(recentChatsGroup([], "/app/chat")).toBeNull();
});
