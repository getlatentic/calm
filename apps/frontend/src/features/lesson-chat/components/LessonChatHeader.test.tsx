// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { LessonChatHeader } from "./LessonChatHeader";

vi.mock("@/shared/components/ui/sidebar", () => ({
  useSidebar: () => ({ isMobile: false, toggleSidebar: vi.fn() }),
}));

const lesson = { closed: false, onReopen: vi.fn(), status: null };

const show = (place: string) =>
  render(
    <MemoryRouter>
      <LessonChatHeader heading={{ title: "Mixed fractions", place }} lesson={lesson} newChat={null} />
    </MemoryRouter>,
  );

it("links the class and week to the class home", () => {
  show("JSS1 Mathematics · Week 1");
  expect(screen.getByRole("link", { name: "JSS1 Mathematics · Week 1" }).getAttribute("href")).toBe("/app/chat");
});

it("shows no empty link when the class is not known", () => {
  show("");
  expect(screen.queryByRole("link")).toBeNull();
});
