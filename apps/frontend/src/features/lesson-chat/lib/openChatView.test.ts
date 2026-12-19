import { describe, expect, it } from "vitest";

import type { LessonChat } from "../api/lessonChats";
import type { Material } from "./attachments";

import { chatNameLookup, materialLabel, openedAt, paneShown, paneStatusOf, waitingToRead } from "./openChatView";

const material = (over: Partial<Material>): Material => ({
  contentId: "m1",
  type: "quiz",
  label: "Quiz",
  approvedVersion: null,
  newestVersion: 1,
  status: "pending",
  ...over,
});

describe("waitingToRead", () => {
  it("counts a material whose newest version is not the one learners see", () => {
    const materials = [
      material({ contentId: "a", approvedVersion: 2, newestVersion: 2 }),
      material({ contentId: "b", approvedVersion: 1, newestVersion: 2 }),
      material({ contentId: "c", approvedVersion: null, newestVersion: 1 }),
    ];
    expect(waitingToRead(materials)).toBe(2);
  });
});

describe("paneStatusOf", () => {
  it("says how many to read, and nothing when none", () => {
    expect(paneStatusOf(3)).toBe("3 to read");
    expect(paneStatusOf(0)).toBeNull();
  });
});

describe("materialLabel", () => {
  it("finds the label of a material by its content id", () => {
    expect(materialLabel([material({})], "m1")).toBe("Quiz");
    expect(materialLabel([material({})], "gone")).toBeUndefined();
  });
});

describe("openedAt", () => {
  const materials = [material({ newestVersion: 4 })];

  it("opens the version asked for", () => {
    expect(openedAt(materials, "m1", 2)).toEqual({ contentId: "m1", version: 2 });
  });

  it("opens the newest when no version is asked for, and the first for a material not known", () => {
    expect(openedAt(materials, "m1", null)).toEqual({ contentId: "m1", version: 4 });
    expect(openedAt(materials, "gone", null)).toEqual({ contentId: "gone", version: 1 });
  });
});

describe("chatNameLookup", () => {
  const chats = [
    { chat_id: "C1", title: "Fractions" },
    { chat_id: "C2", title: null },
  ] as LessonChat[];

  it("names a chat by its title, or as a new chat before it has one", () => {
    const nameOf = chatNameLookup(chats);
    expect(nameOf("C1")).toBe("Fractions");
    expect(nameOf("C2")).toBe("New chat");
  });

  it("has no name for a chat that is not listed", () => {
    expect(chatNameLookup(chats)("C9")).toBeNull();
  });
});

describe("paneShown", () => {
  const lesson = { closed: false, hasContent: false, reading: false, stored: true };

  it("shows a lesson that has a plan or a material", () => {
    expect(paneShown({ ...lesson, hasContent: true })).toBe(true);
  });

  it("keeps the room for a stored chat while its lesson is read, so the page does not rearrange", () => {
    expect(paneShown({ ...lesson, reading: true })).toBe(true);
  });

  it("holds nothing for a new chat while its lesson is read", () => {
    expect(paneShown({ ...lesson, reading: true, stored: false })).toBe(false);
  });

  it("shows nothing once a lesson turns out to have nothing", () => {
    expect(paneShown(lesson)).toBe(false);
  });

  it("stays shut after she closed it", () => {
    expect(paneShown({ ...lesson, closed: true, hasContent: true })).toBe(false);
  });
});
