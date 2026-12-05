import type { OnboardableRole, UserSummary } from "../types";

export const userName = (user: Pick<UserSummary, "email" | "full_name">): string =>
  user.full_name ?? user.email ?? "this user";

type Learner = { class_name?: null | string; code?: null | string; full_name: string; student_id: string };

/** A learner as the picker shows them: name, class, student ID and whether they already have a portal code. */
export function learnerOptions(learners: readonly Learner[]): { label: string; value: string }[] {
  return learners.map((learner) => {
    const className = learner.class_name ? ` · ${learner.class_name}` : "";
    const portal = learner.code ? " · has portal code" : "";
    return { value: learner.student_id, label: `${learner.full_name}${className} · ${learner.student_id}${portal}` };
  });
}

export type CreateUserCopy = {
  codeLabel: string;
  codePlaceholder: string;
  codeRequired: boolean;
  showLearnerPicker: boolean;
  showRaterHelp: boolean;
};

/** What the add-user form asks for, by the role chosen: a student needs a code and a profile. */
export function createUserCopy(role: OnboardableRole): CreateUserCopy {
  const isStudent = role === "student";
  return {
    codeLabel: isStudent ? "Access code" : "Access code (optional)",
    codePlaceholder: isStudent ? "e.g. st-ada-obi" : "Leave empty: they sign in with Google",
    codeRequired: isStudent,
    showLearnerPicker: isStudent,
    showRaterHelp: role === "rater",
  };
}

export const learnerPlaceholder = (isLoading: boolean): string =>
  isLoading ? "Loading learners…" : "Select a learner…";

export const createButtonLabel = (isPending: boolean): string => (isPending ? "Creating…" : "Create user");

export const createErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Couldn't create user.";

export const ANY_EXPERIMENT = "any";

type Experiment = { experiment_code: string; experiment_id: string; lesson_title?: null | string };

/** The experiments to narrow the student list by, "Any experiment" first. */
export function experimentOptions(experiments: readonly Experiment[]): { label: string; value: string }[] {
  return [
    { value: ANY_EXPERIMENT, label: "Any experiment" },
    ...experiments.map((experiment) => {
      const lesson = experiment.lesson_title ? ` · ${experiment.lesson_title}` : "";
      return { value: experiment.experiment_id, label: `${experiment.experiment_code}${lesson}` };
    }),
  ];
}

/** The filter stores "no experiment" as an empty string; the select needs a value for it. */
export const experimentFilterValue = (stored: string): string => stored || ANY_EXPERIMENT;

export const experimentFromOption = (option: string): string => (option === ANY_EXPERIMENT ? "" : option);

/** The experiment filter is for a research manager looking at students. */
export const showExperimentFilter = (role: string, isResearchManager: boolean): boolean =>
  role === "student" && isResearchManager;
