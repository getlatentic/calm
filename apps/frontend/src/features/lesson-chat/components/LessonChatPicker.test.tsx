// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { LessonChat } from "../api/lessonChats";

import { LessonChatPicker } from "./LessonChatPicker";

const chat = (id: string, title: null | string): LessonChat => ({
  chat_id: id,
  title,
  created_by: null,
  created_at: "2026-11-21T10:00:00Z",
  last_at: "2026-11-21T10:00:00Z",
  materials: [],
  working: false,
});

const picker = (chats: LessonChat[], selected: null | string, onStart = vi.fn(), isEmpty = false) =>
  render(
    <LessonChatPicker
      choices={{ chats, selected, labelOf: () => undefined, onSelect: vi.fn() }}
      isEmpty={isEmpty}
      starting={false}
      onStart={onStart}
    />,
  );

it("calls an open chat the list does not hold yet a new chat, not a heading", () => {
  picker([], "RVT-1");
  expect(screen.getByTestId("chat-picker").textContent).toBe("New chat");
});

it("names the open chat, and has one way to start another", () => {
  const onStart = vi.fn();
  picker([chat("RVT-1", "Make slides")], "RVT-1", onStart);

  expect(screen.getByTestId("chat-picker").textContent).toBe("Make slides");
  fireEvent.click(screen.getByTestId("new-chat"));
  expect(onStart).toHaveBeenCalledOnce();
  expect(screen.getAllByLabelText("New chat")).toHaveLength(1);
});

it("says how many chats the lesson has beside the open one", () => {
  picker([chat("RVT-1", "Make slides"), chat("RVT-2", "Quiz")], "RVT-1");
  expect(screen.getByTestId("chat-picker").textContent).toBe("Make slides· 2");
});

it("shows no chat controls on an empty chat with no other chat to go to", () => {
  picker([chat("RVT-1", null)], "RVT-1", vi.fn(), true);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});

it("lets an empty chat go back to the others, with no pencil to start one more", () => {
  picker([chat("RVT-1", null), chat("RVT-2", "Quiz")], "RVT-1", vi.fn(), true);
  expect(screen.getByTestId("chat-picker").textContent).toBe("New chat· 2");
  expect(screen.queryByTestId("new-chat")).toBeNull();
});

it("does not list chats nobody wrote in, nor count them", () => {
  picker([chat("RVT-1", null), chat("RVT-2", null), chat("RVT-3", "Quiz")], "RVT-1", vi.fn(), true);
  expect(screen.getByTestId("chat-picker").textContent).toBe("New chat· 2");
});
