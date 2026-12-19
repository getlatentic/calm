// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { RecentChatList } from "./RecentChatList";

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

it("lists each recent chat as a link to it", () => {
  render(
    <MemoryRouter>
      <RecentChatList rows={rows} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: "Recent chats" })).toBeTruthy();
  expect(screen.getAllByTestId("recent-chat").map((row) => row.getAttribute("href"))).toEqual([
    "/app/lessons/l1/chats/a",
    "/app/lessons/l2/chats/b",
  ]);
});

it("shows nothing before there is a chat", () => {
  const { container } = render(
    <MemoryRouter>
      <RecentChatList rows={[]} />
    </MemoryRouter>,
  );
  expect(container.innerHTML).toBe("");
});
