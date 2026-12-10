import { expect, it } from "vitest";

import {
  chatStoreKey,
  isChatPath,
  lessonChatAsking,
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

it("each chat keeps what she said apart from the lesson's other chats", () => {
  expect(chatStoreKey("L-1")).toBe("calm.chat.L-1");
  expect(chatStoreKey("L-1", "slide-deck")).toBe("calm.chat.L-1.slide-deck");
});

it("a request travels to the lesson's chats, or to one chat of them", () => {
  expect(lessonChatAsking("L-1", "Make the slides & notes")).toBe(
    "/app/lessons/L-1/chats?ask=Make%20the%20slides%20%26%20notes",
  );
  expect(lessonChatAsking("L-1", "Plan it", "c-9")).toBe("/app/lessons/L-1/chats/c-9?ask=Plan%20it");
});
