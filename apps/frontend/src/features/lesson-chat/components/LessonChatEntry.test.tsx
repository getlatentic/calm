// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { LessonChatEntry } from "./LessonChatEntry";

const state = vi.hoisted(() => ({ chats: undefined as unknown[] | undefined }));

vi.mock("../hooks/useLessonChats", () => ({
  useLessonChats: () => ({ data: state.chats }),
}));

afterEach(cleanup);

const entry = () => {
  render(
    <MemoryRouter>
      <LessonChatEntry lessonId="L-1" />
    </MemoryRouter>,
  );
  const link = screen.getByRole("link");
  return [link.textContent, link.getAttribute("href")];
};

it("goes to the lesson's chats, and says what is there", () => {
  state.chats = [];
  expect(entry()).toEqual(["Chat about the lessonStart a chat", "/app/lessons/L-1/chats"]);
  cleanup();
  state.chats = [{ chat_id: "RVT-1" }];
  expect(entry()[0]).toBe("Chat about the lessonOpen chat");
  cleanup();
  state.chats = [{ chat_id: "RVT-1" }, { chat_id: "RVT-2" }];
  expect(entry()[0]).toBe("Chat about the lesson2 chats");
});
