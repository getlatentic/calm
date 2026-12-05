import type { WorkspaceClass } from "@/features/workspaces/api";

import type { Curriculum } from "./api";

/** The classes to pick from, led by the choice of a new one. */
export function classOptions(classes: WorkspaceClass[], newClassValue: string): { label: string; value: string }[] {
  return [
    { value: newClassValue, label: "A new class" },
    ...classes.map((c) => ({ value: c.class_id, label: c.name })),
  ];
}

/** The curricula a class can be taught, by name. */
export function curriculumOptions(offered: Curriculum[]): { label: string; value: string }[] {
  return offered.map((choice) => ({ value: choice.course_id, label: choice.name }));
}

const TERM_CLASS = {
  picked:
    "h-auto rounded-none border px-3 py-2 font-normal hover:bg-transparent border-primary bg-accent text-foreground aria-pressed:bg-accent",
  other: "h-auto rounded-none border px-3 py-2 font-normal hover:bg-transparent border-input text-muted-foreground",
};

/** Each term to pick from, with the look that says whether it is the one picked. */
export function termChoices(terms: string[], picked: string): { className: string; term: string }[] {
  return terms.map((term) => ({ term, className: TERM_CLASS[term === picked ? "picked" : "other"] }));
}
