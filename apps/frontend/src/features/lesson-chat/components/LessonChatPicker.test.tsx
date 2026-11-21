// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { LessonChat } from "../api/lessonChats";
import { LessonChatPicker } from "./LessonChatPicker";

afterEach(cleanup);

const chat = (id: string, title: string | null): LessonChat => ({
  chat_id: id,
  title,
  created_by: null,
  created_at: "2026-11-21T10:00:00Z",
  last_at: "2026-11-21T10:00:00Z",
  materials: [],
  working: false,
});

const picker = (chats: LessonChat[], selected: string | null, onStart = vi.fn()) =>
  render(
    <LessonChatPicker
      chats={chats}
      selected={selected}
      labelOf={() => undefined}
      onSelect={vi.fn()}
      onStart={onStart}
      starting={false}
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
