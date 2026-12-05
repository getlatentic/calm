import type { SubjectOfferingCatalog } from "../types";

type Catalog = Pick<SubjectOfferingCatalog, "core_compulsory_subjects" | "fields_of_study"> | undefined;

/** How many field core subjects a learner takes. */
const CORE_SUBJECT_COUNT = 3;

/** The core subjects a field of study offers; none until a field is chosen. */
export function coreSubjectsOf(catalog: Catalog, field: string): string[] {
  if (!field) {
    return [];
  }
  return catalog?.fields_of_study[field] ?? [];
}

/** Every subject the learner takes: the compulsory ones, their core picks and their trade subject. */
export function subjectSummaryOf(catalog: Catalog, core: readonly string[], trade: string): string[] {
  if (!catalog) {
    return [];
  }
  const compulsory = catalog.core_compulsory_subjects.filter((subject) => subject !== "One Trade Subject");
  return [...compulsory, ...core, ...(trade ? [trade] : [])];
}

export type CorePick = { kind: "added" | "removed"; subjects: string[] } | { kind: "full" };

/** The core picks after the learner toggles one subject: it leaves when picked, joins when there is room, else the picks are full. */
export function toggleCorePick(current: readonly string[], subject: string): CorePick {
  if (current.includes(subject)) {
    return { kind: "removed", subjects: current.filter((item) => item !== subject) };
  }
  if (current.length >= CORE_SUBJECT_COUNT) {
    return { kind: "full" };
  }
  return { kind: "added", subjects: [...current, subject] };
}

/** The core picks that stay when the field of study changes: those the new field offers. */
export const keepCoreSubjects = (current: readonly string[], offered: readonly string[]): string[] =>
  current.filter((subject) => offered.includes(subject));
