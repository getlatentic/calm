import { expect, it } from "vitest";

import type { LearnerResults } from "../types";

import { learnerOverview } from "./learnerOverview";

const test = (lesson: string, correct: number, band: "extend" | "reinforce" | "remediate") => ({
  lesson_period_id: lesson,
  lesson_title: `Lesson ${lesson}`,
  band,
  correct,
  out_of: 10,
  taken_at: "2026-11-01T00:00:00Z",
});
const objective = (lesson: string, text: string, band: "extend" | "reinforce" | "remediate") => ({
  objective_text: text,
  lesson_period_id: lesson,
  lesson_title: `Lesson ${lesson}`,
  band,
  correct: 1,
  out_of: 3,
});
const lesson = (id: string, revision_note: "approved" | "not_made" | "to_review") => ({
  lesson_period_id: id,
  lesson_title: `Lesson ${id}`,
  correct: 1,
  out_of: 3,
  band: null,
  revision_note,
  revision_note_id: revision_note === "not_made" ? null : `N-${id}`,
});

const RESULTS: LearnerResults = {
  student_id: "ST-1",
  full_name: "Chinedu Eze",
  tests: [test("c", 3, "remediate"), test("b", 6, "reinforce"), test("a", 8, "extend")],
  objectives: [
    objective("a", "Round numbers", "remediate"),
    objective("c", "Add fractions", "remediate"),
    objective("b", "Compare fractions", "reinforce"),
    objective("a", "Order numbers", "extend"),
  ],
  lessons: [lesson("c", "not_made"), lesson("b", "to_review"), lesson("a", "approved")],
};

it("leads with the latest test and the way scores went, oldest first", () => {
  const overview = learnerOverview(RESULTS);
  expect(overview.latest?.lesson_period_id).toBe("c");
  expect(overview.recent.map((t) => t.correct)).toEqual([8, 6, 3]);
  expect(overview.trend).toBe("Scores fell from 8 to 3 over the last 3 lessons.");
  expect(overview.history.map((t) => t.lesson_period_id)).toEqual(["a", "b", "c"]);
});

it("counts objectives by standing, and lists the gaps from the newest test first", () => {
  const overview = learnerOverview(RESULTS);
  expect(overview.counts).toEqual({ gaps: 2, onTrack: 1, strengths: 1 });
  expect(overview.gaps.map((o) => o.objective_text)).toEqual(["Add fractions", "Round numbers"]);
});

it("points at the note waiting for the teacher before one already approved", () => {
  expect(learnerOverview(RESULTS).note?.revision_note_id).toBe("N-b");
});

it("a learner with no test has nothing to lead with", () => {
  const overview = learnerOverview({ ...RESULTS, tests: [], objectives: [], lessons: [] });
  expect([overview.latest, overview.trend, overview.note, overview.gaps]).toEqual([null, null, null, []]);
});
