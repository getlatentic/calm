// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { LessonChatEntry } from "./LessonChatEntry";

const state = vi.hoisted(() => ({ chats: undefined as unknown[] | undefined }));

vi.mock("../hooks/useLessonChats", () => ({
  useLessonChats: () => ({ data: state.chats }),
}));
vi.mock("../hooks/useLessonMaterials", () => ({
  useLessonMaterials: () => ({ materials: [{ contentId: "AT-1", label: "Slides" }] }),
}));

afterEach(cleanup);

const chat = (id: string, title: string | null, last_at: string, materials: string[] = []) => ({
  chat_id: id,
  title,
  created_by: null,
  created_at: last_at,
  last_at,
  materials,
  working: false,
});

const links = () =>
  screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);

it("offers a first chat when there are none", () => {
  state.chats = [];
  render(
    <MemoryRouter>
      <LessonChatEntry lessonId="L-1" />
    </MemoryRouter>,
  );
  expect(links()).toEqual([["Chat about the lessonStart a chat", "/app/lessons/L-1/chats"]]);
});

it("lists the chats by their names and what they made, the latest first", () => {
  state.chats = [
    chat("RVT-1", "Make slides", "2020-01-01T10:00:00Z", ["AT-1"]),
    chat("RVT-2", null, "2020-01-02T10:00:00Z"),
  ];
  render(
    <MemoryRouter>
      <LessonChatEntry lessonId="L-1" />
    </MemoryRouter>,
  );
  const found = links();
  expect(found.map((l) => l[1])).toEqual([
    "/app/lessons/L-1/chats/RVT-2",
    "/app/lessons/L-1/chats/RVT-1",
    "/app/lessons/L-1/chats",
  ]);
  expect(found[0][0]).toMatch(/^New chat/);
  expect(found[1][0]).toMatch(/^Make slidesSlides · /);
});
