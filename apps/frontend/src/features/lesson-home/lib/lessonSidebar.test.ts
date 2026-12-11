import { expect, it } from "vitest";

import type { HomeRow } from "./lessonHome";

import { lessonSidebarGroups } from "./lessonSidebar";

const HOME = "/app/lessons/P-1";
const row = (key: string, over: Partial<HomeRow> = {}): HomeRow => ({
  key,
  title: key,
  status: "complete",
  ...over,
});
const rows = {
  plan: row("Plan", { href: "/app/lesson-plan/LP-1" }),
  materials: [
    row("Lesson note", { href: "/app/content/C-1" }),
    row("Slides", { status: "notStarted", create: { type: "slides" } }),
  ],
  learners: [row("Class evidence", { status: "locked" })],
};

it("lists the overview and the plan, the materials and the learners' lines in that order", () => {
  const groups = lessonSidebarGroups(HOME, rows, HOME);

  expect(groups.map((group) => group.items.map((item) => item.label))).toEqual([
    ["Overview", "Plan"],
    ["Lesson note", "Slides"],
    ["Class evidence"],
  ]);
  expect(groups[1].heading).toBe("Materials");
});

it("keeps a locked line in the list, dimmed and not a link", () => {
  const evidence = lessonSidebarGroups(HOME, rows, HOME)[2].items[0];

  expect(evidence).toEqual({ id: "Class evidence", label: "Class evidence", disabled: true });
});

it("selects the material whose page is open, and the plan on any plan page", () => {
  const onMaterial = lessonSidebarGroups(HOME, rows, "/app/content/C-1");
  expect(onMaterial[1].items[0].active).toBe(true);
  expect(onMaterial[0].items[1].active).toBe(false);

  const onPlan = lessonSidebarGroups(HOME, rows, "/app/lesson-plan/LP-1");
  expect(onPlan[0].items[1].active).toBe(true);
  expect(onPlan[0].items[0].active).toBe(false);
});

it("selects the overview on the lesson's own page, and a way back to it from anywhere", () => {
  const onHome = lessonSidebarGroups(HOME, rows, HOME)[0].items[0];
  expect(onHome).toEqual({ label: "Overview", href: HOME, active: true });

  const onMaterial = lessonSidebarGroups(HOME, rows, "/app/content/C-1")[0].items[0];
  expect(onMaterial).toMatchObject({ href: HOME, active: false });
});

it("sends a material not made yet to the lesson, and never selects it", () => {
  const slides = lessonSidebarGroups(HOME, rows, HOME)[1].items[1];

  expect(slides).toMatchObject({ label: "Slides", href: HOME, active: false });
});

it("marks the materials the agent is writing", () => {
  const groups = lessonSidebarGroups(HOME, rows, HOME, new Set(["Slides"]));

  expect(groups[1].items.map((item) => item.working)).toEqual([false, true]);
});

it("gives every line its own ID, though materials not made yet all lead to the lesson", () => {
  const notMade = [row("Revision note", { status: "notStarted" }), row("Class test", { status: "notStarted" })];
  const { items } = lessonSidebarGroups(HOME, { ...rows, materials: notMade }, HOME)[1];

  expect(items.map((item) => item.href)).toEqual([HOME, HOME]);
  expect(new Set(items.map((item) => item.id)).size).toBe(2);
});
