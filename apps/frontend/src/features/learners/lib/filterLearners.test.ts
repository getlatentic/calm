import { expect, it } from "vitest";

import type { LearnerProfile } from "../types";
import { filterLearners } from "./filterLearners";

const learner = (full_name: string): LearnerProfile => ({
  student_id: full_name,
  full_name,
  grade: "JSS1",
  track: "General",
});

it("lists a class by name", () => {
  const names = filterLearners([learner("Ibrahim S."), learner("Adaeze O.")], "").map((l) => l.full_name);

  expect(names).toEqual(["Adaeze O.", "Ibrahim S."]);
});

it("keeps the learners whose name holds the search, ignoring case and spaces around it", () => {
  const names = filterLearners([learner("Adaeze O."), learner("Chinedu E.")], "  CHIN ").map((l) => l.full_name);

  expect(names).toEqual(["Chinedu E."]);
});
