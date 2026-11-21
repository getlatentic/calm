import { expect, it } from "vitest";

import {
  chatStoreKey,
  classChatPath,
  isChatPath,
  isRowOpen,
  lessonChatPath,
  lessonChatsPath,
} from "./chatPaths";

it("a plan's chat is the lesson's chat; a material's sits under it by its type", () => {
  expect(lessonChatPath("L-1")).toBe("/app/lessons/L-1/chat");
  expect(lessonChatPath("L-1", "lesson-plan")).toBe("/app/lessons/L-1/chat");
  expect(lessonChatPath("L-1", "slide-deck")).toBe("/app/lessons/L-1/chat/slide-deck");
});

it("both are chat paths; the lesson's other pages are not", () => {
  expect(isChatPath(lessonChatPath("L-1"))).toBe(true);
  expect(isChatPath(lessonChatPath("L-1", "class-test"))).toBe(true);
  expect(isChatPath("/app/lessons/L-1")).toBe(false);
  expect(isChatPath("/app/lessons/L-1/plan/new")).toBe(false);
  expect(isChatPath("/app/lessons")).toBe(false);
});

it("the chats about the whole lesson are chat paths too", () => {
  expect(lessonChatsPath("L-1")).toBe("/app/lessons/L-1/chats");
  expect(lessonChatsPath("L-1", "RVT-1")).toBe("/app/lessons/L-1/chats/RVT-1");
  expect(isChatPath(lessonChatsPath("L-1"))).toBe(true);
  expect(isChatPath(lessonChatsPath("L-1", "RVT-1"))).toBe(true);
  expect(isChatPath("/app/lessons/L-1/chats/RVT-1/more")).toBe(false);
});

it("a lesson's row opens the chat about what was talked of last", () => {
  expect(classChatPath("L-1", "lesson")).toBe("/app/lessons/L-1/chats");
  expect(classChatPath("L-1", "slide-deck")).toBe("/app/lessons/L-1/chat/slide-deck");
  expect(classChatPath("L-1")).toBe("/app/lessons/L-1/chat");
});

it("a lesson's row is open in any of the lesson's chats, and another row only on its page", () => {
  const row = classChatPath("L-1", "lesson");
  expect(isRowOpen("/app/lessons/L-1/chats", row)).toBe(true);
  expect(isRowOpen("/app/lessons/L-1/chats/RVT-2", row)).toBe(true);
  expect(isRowOpen("/app/lessons/L-2/chats/RVT-2", row)).toBe(false);
  const plan = classChatPath("L-1");
  expect(isRowOpen("/app/lessons/L-1/chat", plan)).toBe(true);
  expect(isRowOpen("/app/lessons/L-1/chat/slide-deck", plan)).toBe(false);
});

it("each chat keeps what she said apart from the lesson's other chats", () => {
  expect(chatStoreKey("L-1")).toBe("calm.chat.L-1");
  expect(chatStoreKey("L-1", "slide-deck")).toBe("calm.chat.L-1.slide-deck");
});
