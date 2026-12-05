import { expect, it } from "vitest";

import { chooseSidebar, type SidebarFacts } from "./sidebarChoice";

const FACTS: SidebarFacts = {
  classesLoading: false,
  hasClass: true,
  isAdmin: false,
  lessonResolving: false,
  lessonPeriodId: null,
  lastLesson: null,
  inChat: false,
};
const choose = (facts: Partial<SidebarFacts>) => chooseSidebar({ ...FACTS, ...facts });

it("shows nothing while the classes load, whatever else holds", () => {
  expect(
    choose({ classesLoading: true, isAdmin: true, lessonPeriodId: "P1", hasClass: false }),
  ).toEqual({ kind: "empty" });
});

it("gives a person with no class the admin pages if they are an admin, else nothing", () => {
  expect(choose({ hasClass: false, isAdmin: true, lessonPeriodId: "P1" })).toEqual({ kind: "admin" });
  expect(choose({ hasClass: false, lessonPeriodId: "P1" })).toEqual({ kind: "empty" });
});

it("keeps the last lesson, or nothing, while the page's lesson is found", () => {
  expect(choose({ lessonResolving: true, lastLesson: "P0" })).toEqual({
    kind: "lesson",
    lessonPeriodId: "P0",
  });
  expect(choose({ lessonResolving: true })).toEqual({ kind: "empty" });
});

it("prefers the last lesson to the found one while the lesson is still being found", () => {
  expect(choose({ lessonResolving: true, lastLesson: "P0", lessonPeriodId: "P1" })).toEqual({
    kind: "lesson",
    lessonPeriodId: "P0",
  });
});

it("shows the lesson once found, and the class outside a lesson", () => {
  expect(choose({ lessonPeriodId: "P1" })).toEqual({ kind: "lesson", lessonPeriodId: "P1" });
  expect(choose({})).toEqual({ kind: "class" });
});

it("keeps the class around a chat, whether or not a lesson is found or being found", () => {
  expect(choose({ inChat: true, lessonPeriodId: "P1", lastLesson: "P1" })).toEqual({ kind: "class" });
  expect(choose({ inChat: true, lessonResolving: true, lastLesson: "P1" })).toEqual({ kind: "class" });
});

it("lets the admin pages win over a chat or lesson only when there is no class", () => {
  expect(choose({ isAdmin: true, inChat: true })).toEqual({ kind: "class" });
});
