import { describe, expect, it } from "vitest";

import type { ResearchLearner } from "../types";

import { resolveCurrentLearners } from "./currentLearnersView";

const learner = { student_id: "s" } as ResearchLearner;

describe("resolveCurrentLearners", () => {
  it("asks for a class first", () => {
    expect(resolveCurrentLearners({ classId: "", learners: [learner] }).kind).toBe("noClassPicked");
  });

  it("is empty for a class with no learners or none loaded", () => {
    expect(resolveCurrentLearners({ classId: "c", learners: [] }).kind).toBe("empty");
    expect(resolveCurrentLearners({ classId: "c", learners: undefined }).kind).toBe("empty");
  });

  it("lists the learners", () => {
    expect(resolveCurrentLearners({ classId: "c", learners: [learner] })).toEqual({
      kind: "learners",
      learners: [learner],
    });
  });
});
