import { expect, it } from "vitest";

import type { RecentChat } from "@/features/lesson-chat/api/lessonChats";

import { recentChatRows } from "./recentChatRows";

const NOW = Date.parse("2026-12-18T12:00:00Z");

const chat = (over: Partial<RecentChat>): RecentChat => ({
  chat_id: "RVT-1",
  last_at: "2026-12-18T10:00:00Z",
  lesson_id: "lesson-1",
  lesson_title: "Millions and billions",
  period_number: 2,
  title: "Slides for Monday",
  week_number: 3,
  working: false,
  ...over,
});

it("names the chat, its lesson and when, and opens that chat", () => {
  expect(recentChatRows([chat({})], NOW)).toEqual([
    {
      key: "RVT-1",
      title: "Slides for Monday",
      lesson: "Millions and billions",
      detail: "Millions and billions · 2 h ago",
      href: "/app/lessons/lesson-1/chats/RVT-1",
    },
  ]);
});

it("places a lesson with no title by its week and period, and says when a chat is working", () => {
  const [row] = recentChatRows([chat({ lesson_title: null, working: true })], NOW);
  expect(row.detail).toBe("Week 3, lesson 2 · working now");
});
