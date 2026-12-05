import { expect, it } from "vitest";

import type { ManualPlanContext } from "../api/manualCreate";

import {
  lessonFacts,
  manualEntryLoadOf,
  objectivesToMapNote,
  readiness,
} from "./manualEntryView";

const lesson: ManualPlanContext = {
  session_id: "S-1",
  subject: "Maths",
  grade: "JSS1",
  term: "",
  week: 2,
  topic: "Fractions",
  subtopic: "Mixed fractions",
  curriculum_objectives: [],
};

it("waits while the lesson loads, fails when it errors or is empty, and is ready with it", () => {
  expect(
    manualEntryLoadOf({ isLoading: true, isError: false, data: undefined }),
  ).toEqual({ kind: "loading" });
  expect(
    manualEntryLoadOf({ isLoading: false, isError: true, data: lesson }),
  ).toEqual({ kind: "failed" });
  expect(
    manualEntryLoadOf({ isLoading: false, isError: false, data: undefined }),
  ).toEqual({ kind: "failed" });
  expect(
    manualEntryLoadOf({ isLoading: false, isError: false, data: lesson }),
  ).toEqual({ kind: "ready", lesson });
});

it("joins the lesson's facts and leaves out the empty ones", () => {
  expect(lessonFacts(lesson)).toBe("Maths · JSS1 · Week 2");
});

it("counts the curriculum objectives to map to, in the singular for one", () => {
  expect(objectivesToMapNote(1)).toBe(
    "1 curriculum objective to map your objectives to.",
  );
  expect(objectivesToMapNote(3)).toBe(
    "3 curriculum objectives to map your objectives to.",
  );
});

it("counts what is left to fill, or says the plan is ready", () => {
  expect(readiness([])).toEqual({ ready: true });
  expect(readiness(["A.", "B."])).toEqual({
    ready: false,
    left: 2,
    detail: "A.. B.",
  });
});
