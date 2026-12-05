import { termsOf } from "@/features/class-landing/lib/weeks";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

export type ClassTermView =
  | { kind: "hidden" }
  | { kind: "choose"; current: TeachingWorkspace; terms: TeachingWorkspace[] };

/** The terms to choose among, shown only for the open class and only when it has more than one. */
export function resolveClassTerm(
  classId: string,
  workspaces: TeachingWorkspace[],
  currentWorkspace: TeachingWorkspace | null,
): ClassTermView {
  if (currentWorkspace?.class_id !== classId) return { kind: "hidden" };
  const terms = termsOf(workspaces, currentWorkspace);
  if (terms.length < 2) return { kind: "hidden" };
  return { kind: "choose", current: currentWorkspace, terms };
}

/** The term a toggle selection names, when it names one of the terms. */
export function termChosen(terms: TeachingWorkspace[], selectedIds: string[]): TeachingWorkspace | undefined {
  return terms.find((term) => term.id === selectedIds[0]);
}
