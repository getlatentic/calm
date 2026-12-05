import { describe, expect, it } from "vitest";

import type { OnBehalfObjective } from "../api/onBehalf";

import {
  NO_STUDENT,
  objectiveLabel,
  objectiveOptions,
  rosterLine,
  saveErrorMessage,
  studentChoiceValue,
  studentIdOfChoice,
  studentOptions,
  withoutQuestion,
  withQuestionChanged,
} from "./entryFacts";

const question = (id: string) => ({ id, question: "q", model_answer: "", lesson_objective_id: "" });

describe("student picker", () => {
  it("puts the placeholder before the learners", () => {
    expect(studentOptions([{ student_id: "s", full_name: "Ada" }])).toEqual([
      { value: NO_STUDENT, label: "— pick a student to record —" },
      { value: "s", label: "Ada" },
    ]);
  });
  it("maps between a selection and the placeholder", () => {
    expect(studentChoiceValue("")).toBe(NO_STUDENT);
    expect(studentChoiceValue("s")).toBe("s");
    expect(studentIdOfChoice(NO_STUDENT)).toBe("");
    expect(studentIdOfChoice("s")).toBe("s");
  });
});

describe("rosterLine", () => {
  it("pluralises students and adds the nudge when no items exist", () => {
    expect(rosterLine({ availableCount: 1, learnerCount: 1, itemCount: 2 })).toBe("1 of 1 student left to record.");
    expect(rosterLine({ availableCount: 0, learnerCount: 3, itemCount: 0 })).toBe(
      "0 of 3 students left to record. No classwork items entered yet — you can still record per-objective scores.",
    );
  });
});

describe("saveErrorMessage", () => {
  it("uses the error's message, else a default", () => {
    expect(saveErrorMessage(new Error("nope"))).toBe("nope");
    const blank = new Error("placeholder");
    blank.message = "";
    expect(saveErrorMessage(blank)).toBe("Could not save — please try again.");
    expect(saveErrorMessage(null)).toBe("Could not save — please try again.");
  });
});

describe("objectives and questions", () => {
  const objective = { lesson_objective_id: "o1", objective_text: "" } as OnBehalfObjective;
  it("labels an objective by its text, else its id", () => {
    expect(objectiveLabel(objective)).toBe("o1");
    expect(objectiveOptions([{ ...objective, objective_text: "Add" }])).toEqual([{ value: "o1", label: "Add" }]);
  });
  it("removes and changes a question by id", () => {
    expect(withoutQuestion([question("a"), question("b")], "a").map((q) => q.id)).toEqual(["b"]);
    expect(withQuestionChanged([question("a"), question("b")], "b", { question: "x" }).map((q) => q.question)).toEqual([
      "q",
      "x",
    ]);
  });
});
