import type { Option } from "@/shared/components/ui/option-select";

import type {
  ResearchLearner,
  SchoolClass,
  SchoolSetupCatalog,
  SchoolSetupWorkspace,
} from "../types";

export type StepState = "current" | "done" | "todo";

export type SetupStep = {
  /** An arrow leads to the next step, so every step but the last has one. */
  hasArrow: boolean;
  href: string;
  label: string;
  /** What the step's marker shows: a tick once done, its number otherwise. */
  marker: number | string;
  n: number;
  state: StepState;
};

type StepInput = Omit<SetupStep, "hasArrow" | "marker">;

/** The numbered steps above the school-setup tabs. Learners need a class first; only a research manager sees the experiment step. */
export function setupSteps(input: { isResearchManager: boolean; schoolId: string; workspaceCount: number; }): SetupStep[] {
  const { schoolId, workspaceCount, isResearchManager } = input;
  const hasWorkspace = workspaceCount > 0;
  const steps: StepInput[] = [
    { n: 1, label: "School details", href: `/admin/schools/${schoolId}/details`, state: "done" },
    {
      n: 2,
      label: "Add a class & teacher",
      href: `/admin/schools/${schoolId}/classes`,
      state: hasWorkspace ? "done" : "current",
    },
    {
      n: 3,
      label: "Add learners",
      href: `/admin/schools/${schoolId}/learners`,
      state: hasWorkspace ? "current" : "todo",
    },
  ];
  if (isResearchManager) {
    steps.push({
      n: 4,
      label: "Create experiment",
      href: `/research/experiments/new?schoolId=${schoolId}`,
      state: "todo",
    });
  }
  return steps.map((step, index) => ({
    ...step,
    marker: step.state === "done" ? "✓" : step.n,
    hasArrow: index < steps.length - 1,
  }));
}

/** The class a learner list shows: the one picked, else the school's first, else none. */
export function selectedClassIdOf(pickedClassId: string, classes: SchoolClass[]): string {
  return pickedClassId || classes[0]?.id || "";
}

export const classOptions = (classes: SchoolClass[]): Option[] =>
  classes.map((item) => {
    const grade = item.grade ? `· ${item.grade}` : "";
    return { value: item.id, label: `${item.name} ${grade}` };
  });

export const learnerLine = (learner: ResearchLearner) => `${learner.code ?? learner.student_id} · ${learner.track}`;

export const workspaceLines = (workspace: SchoolSetupWorkspace): string[] => [
  `${workspace.class_name} · ${workspace.subject_name} · ${workspace.term} · ${workspace.academic_year}`,
  workspace.teacher_name ?? "Teacher",
];

/** The choices each select of the workspace form offers. */
export type WorkspaceChoices = {
  grades: Option[];
  subjects: Option[];
  teachers: Option[];
  terms: Option[];
  years: Option[];
};

const plain = (values: string[]): Option[] => values.map((value) => ({ value, label: value }));

const NO_CATALOG: SchoolSetupCatalog = {
  grade_levels: [],
  subjects: [],
  teachers: [],
  academic_years: [],
  suggested_terms: [],
};

export function workspaceChoices(catalog: SchoolSetupCatalog | undefined): WorkspaceChoices {
  const offered = catalog ?? NO_CATALOG;
  return {
    grades: offered.grade_levels.map((grade) => ({ value: grade.name, label: grade.name })),
    subjects: offered.subjects.map((subject) => ({ value: subject.code, label: subject.name })),
    teachers: offered.teachers.map((teacher) => ({
      value: teacher.id,
      label: teacher.full_name ?? teacher.email,
    })),
    years: plain(offered.academic_years),
    terms: plain(offered.suggested_terms),
  };
}
