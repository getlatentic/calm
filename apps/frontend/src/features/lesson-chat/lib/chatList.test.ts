import { describe, expect, it } from "vitest";

import type { LessonChat } from "../api/lessonChats";

import { ago, byRecent, chatSubtitle, lessonChatName, listedChats } from "./chatList";

const NOW = Date.parse("2026-11-21T12:00:00Z");
const chat = (over: Partial<LessonChat>): LessonChat => ({
  chat_id: "RVT-1",
  title: null,
  created_by: null,
  created_at: "2026-11-21T11:00:00Z",
  last_at: "2026-11-21T11:00:00Z",
  materials: [],
  working: false,
  ...over,
});

describe("lessonChatName", () => {
  it("is the name the first message gave, or new before one", () => {
    expect(lessonChatName(chat({ title: "Make slides" }))).toBe("Make slides");
    expect(lessonChatName(chat({}))).toBe("New chat");
  });
});

describe("byRecent", () => {
  it("puts the chat with the latest activity first", () => {
    const sorted = byRecent([
      chat({ chat_id: "a", last_at: "2026-11-21T09:00:00Z" }),
      chat({ chat_id: "b", last_at: "2026-11-21T11:30:00Z" }),
    ]);
    expect(sorted.map((c) => c.chat_id)).toEqual(["b", "a"]);
  });
});

describe("ago", () => {
  it("says now, minutes, hours, then the day", () => {
    expect(ago("2026-11-21T11:59:40Z", NOW)).toBe("now");
    expect(ago("2026-11-21T11:25:00Z", NOW)).toBe("35 min ago");
    expect(ago("2026-11-21T09:00:00Z", NOW)).toBe("3 h ago");
    expect(ago("2026-11-18T09:00:00Z", NOW)).toMatch(/18/);
  });
});

describe("chatSubtitle", () => {
  const labels: Record<string, string> = { "AT-1": "Slides", "AT-2": "Class test" };
  const labelOf = (id: string) => labels[id];

  it("names the materials the chat made, then when", () => {
    const made = chat({ materials: ["AT-1", "AT-2"], last_at: "2026-11-21T11:25:00Z" });
    expect(chatSubtitle(made, labelOf, NOW)).toBe("Slides, Class test · 35 min ago");
  });

  it("is only when for a chat that made nothing, and skips a material it cannot name", () => {
    expect(chatSubtitle(chat({}), labelOf, NOW)).toBe("1 h ago");
    expect(chatSubtitle(chat({ materials: ["AT-9"] }), labelOf, NOW)).toBe("1 h ago");
  });
});

describe("listedChats", () => {
  it("lists chats with something in them and the open one, not chats nobody wrote in", () => {
    const named = chat({ chat_id: "A", title: "Slides" });
    const working = chat({ chat_id: "B", working: true });
    const made = chat({ chat_id: "C", materials: ["AT-1"] });
    const blank = chat({ chat_id: "D" });
    const open = chat({ chat_id: "E" });
    expect(listedChats([named, working, made, blank, open], "E").map((c) => c.chat_id)).toEqual(["A", "B", "C", "E"]);
  });
});
