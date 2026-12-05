import { expect, it } from "vitest";

import type { WorkspaceClass } from "@/features/workspaces/api";

import type { Curriculum } from "./api";

import { classOptions, curriculumOptions, termChoices } from "./setupChoices";

it("leads the classes with a new one", () => {
  const classes = [{ class_id: "C-1", name: "JSS1 Gold" }] as WorkspaceClass[];
  expect(classOptions(classes, "new")).toEqual([
    { value: "new", label: "A new class" },
    { value: "C-1", label: "JSS1 Gold" },
  ]);
});

it("lists curricula by name", () => {
  expect(curriculumOptions([{ course_id: "M", name: "Maths" }] as Curriculum[])).toEqual([
    { value: "M", label: "Maths" },
  ]);
});

it("gives only the picked term the picked look", () => {
  const [first, second] = termChoices(["Term 1", "Term 2"], "Term 2");
  expect(first.className).toContain("border-input");
  expect(second.className).toContain("border-primary");
});
