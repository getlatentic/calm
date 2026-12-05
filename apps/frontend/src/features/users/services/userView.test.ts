import { describe, expect, it } from "vitest";

import {
  ANY_EXPERIMENT,
  createButtonLabel,
  createErrorMessage,
  createUserCopy,
  experimentFilterValue,
  experimentFromOption,
  experimentOptions,
  learnerOptions,
  learnerPlaceholder,
  showExperimentFilter,
  userName,
} from "./userView";

describe("userName", () => {
  it("prefers the name, then the email, then a stand-in", () => {
    expect(userName({ full_name: "Ada", email: "a@x.org" })).toBe("Ada");
    expect(userName({ full_name: null, email: "a@x.org" })).toBe("a@x.org");
    expect(userName({ full_name: null, email: null })).toBe("this user");
  });
});

describe("learnerOptions", () => {
  it("shows class and portal code only when present", () => {
    const options = learnerOptions([
      { student_id: "S1", full_name: "Ada", class_name: "JSS1", code: "c" },
      { student_id: "S2", full_name: "Obi" },
    ]);
    expect(options.map((option) => option.label)).toEqual(["Ada · JSS1 · S1 · has portal code", "Obi · S2"]);
  });
});

describe("createUserCopy", () => {
  it("asks a student for a code and a profile", () => {
    expect(createUserCopy("student")).toEqual({
      codeLabel: "Access code",
      codePlaceholder: "e.g. st-ada-obi",
      codeRequired: true,
      showLearnerPicker: true,
      showRaterHelp: false,
    });
  });

  it("makes the code optional for others and explains raters", () => {
    expect(createUserCopy("rater")).toMatchObject({
      codeLabel: "Access code (optional)",
      codeRequired: false,
      showRaterHelp: true,
    });
    expect(createUserCopy("teacher").showRaterHelp).toBe(false);
  });
});

describe("labels", () => {
  it("labels the pending states and the error", () => {
    expect(createButtonLabel(true)).toBe("Creating…");
    expect(createButtonLabel(false)).toBe("Create user");
    expect(learnerPlaceholder(true)).toBe("Loading learners…");
    expect(createErrorMessage(new Error("taken"))).toBe("taken");
    expect(createErrorMessage("x")).toBe("Couldn't create user.");
  });
});

describe("experiment filter", () => {
  it("puts Any experiment first and joins code and lesson", () => {
    const options = experimentOptions([{ experiment_id: "e1", experiment_code: "X1", lesson_title: "Fractions" }]);
    expect(options).toEqual([
      { value: ANY_EXPERIMENT, label: "Any experiment" },
      { value: "e1", label: "X1 · Fractions" },
    ]);
  });

  it("maps between the stored empty value and the option", () => {
    expect(experimentFilterValue("")).toBe(ANY_EXPERIMENT);
    expect(experimentFilterValue("e1")).toBe("e1");
    expect(experimentFromOption(ANY_EXPERIMENT)).toBe("");
    expect(experimentFromOption("e1")).toBe("e1");
  });

  it("is for a research manager looking at students", () => {
    expect(showExperimentFilter("student", true)).toBe(true);
    expect(showExperimentFilter("student", false)).toBe(false);
    expect(showExperimentFilter("teacher", true)).toBe(false);
  });
});
