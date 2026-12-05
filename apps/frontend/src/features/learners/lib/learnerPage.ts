import type { ClassLearner, LearnerProfile } from "../types";

/** The name to show: the record's, else the class list's, else a placeholder while neither has loaded. */
export function learnerDisplayName(
  record: Pick<LearnerProfile, "full_name"> | undefined,
  inClass: Pick<ClassLearner, "full_name"> | undefined,
): string {
  return record?.full_name ?? inClass?.full_name ?? "Learner";
}

export const firstNameOf = (fullName: string): string => fullName.split(/\s+/)[0];

/** The line under the name: class or grade, subject and sign-in id; undefined until the record loads. */
export function learnerLine(
  learner: Pick<LearnerProfile, "class_name" | "grade" | "sign_in_id"> | undefined,
  subjectName: string | undefined,
): string | undefined {
  if (!learner) return undefined;
  const signIn = learner.sign_in_id ? `Student ID ${learner.sign_in_id}` : null;
  return [learner.class_name ?? learner.grade, subjectName, signIn].filter(Boolean).join(" · ");
}

/** Each tab as a link, the open one marked. */
export function learnerTabLinks<T extends { label: string; tab: string; }>(
  learnerId: string,
  tabs: readonly T[],
  openTab: string,
): { active: boolean; href: string; label: string; }[] {
  return tabs.map((each) => ({
    href: `/app/learners/${learnerId}/${each.tab}`,
    label: each.label,
    active: each.tab === openTab,
  }));
}

/** What the class list says of a learner: notes waiting, their name for the notes line, and their latest band. */
export function classFacts(inClass: Pick<ClassLearner, "full_name" | "last_test" | "notes_to_review"> | undefined) {
  return {
    notesToReview: inClass?.notes_to_review ?? 0,
    whose: inClass?.full_name ?? "",
    band: inClass?.last_test?.band ?? null,
  };
}
