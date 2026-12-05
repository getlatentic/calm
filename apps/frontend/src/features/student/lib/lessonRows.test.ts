import { expect, it } from "vitest";

import type { Stage } from "./lessonStages";

import { nowLessonView, stageRows, weekLabel } from "./lessonRows";

it("labels the week, with a dash when unknown", () => {
  expect(weekLabel({ week: 4 })).toBe("Week 4");
  expect(weekLabel({ week: null })).toBe("Week —");
});

it("ticks a done stage and numbers the rest by place", () => {
  const stages: Stage[] = [
    { title: "A", detail: "a", state: "done" },
    { title: "B", detail: "b", state: "now", action: { href: "/x", label: "Go" } },
    { title: "C", detail: "c", state: "locked" },
  ];
  const rows = stageRows(stages);
  expect(rows.map((row) => row.mark)).toEqual(["✓", "2", "3"]);
  expect(rows[1]).toMatchObject({ label: "Now", action: { href: "/x", label: "Go" } });
  expect(rows[2]?.ring).toContain("muted-foreground/70");
});

it("offers the test while it is open and the note otherwise", () => {
  const open = nowLessonView({ status: "open" });
  expect(open.kind === "test" && open.pills.map((pill) => pill.current)).toEqual([true, false, false]);
  expect(open.kind === "test" && open.pills[0]?.label).toBe("1 · Take the test");
  expect(open.cta).toBe("Start the test");
  expect(nowLessonView({ status: "ready" })).toEqual({ kind: "note", cta: "Read your note" });
});
