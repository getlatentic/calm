import { nonEmpty } from "@/shared/lib/nonEmpty";

import {
  EXPERIMENT_HYPOTHESES,
  type ExperimentFilters,
  type ExperimentWorkspaceOption,
} from "./experiments";

/** A Select cannot hold an empty value, so "no filter" is this option and maps back to "". */
export const ALL_OPTION = "all";

export const fromOption = (value: string) => (value === ALL_OPTION ? "" : value);

type Option = { label: string; value: string; };

export type ExperimentFilterFields = {
  experimentCode: string;
  hypothesisOptions: Option[];
  hypothesisValue: string;
  query: string;
  schoolOptions: Option[];
  schoolValue: string;
  status: string;
  workspaceOptions: Option[];
  workspaceValue: string;
};

function schoolOptions(workspaces: readonly ExperimentWorkspaceOption[]): Option[] {
  const names = new Map(workspaces.map((w) => [w.school_id, w.school_name]));
  return [
    { value: ALL_OPTION, label: "All schools" },
    ...Array.from(names, ([value, label]) => ({ value, label })),
  ];
}

function workspaceOptions(
  workspaces: readonly ExperimentWorkspaceOption[],
  schoolId: string | undefined
): Option[] {
  const inSchool = schoolId ? workspaces.filter((w) => w.school_id === schoolId) : workspaces;
  return [
    { value: ALL_OPTION, label: "All workspaces" },
    ...inSchool.map((w) => ({ value: w.teacher_workspace_id, label: w.workspace_name })),
  ];
}

const orAll = (value: string | undefined) => (nonEmpty(value) ?? ALL_OPTION);

/** The text and select values the filter bar shows, with "no filter" resolved to its own option. */
export function experimentFilterFields(
  filters: ExperimentFilters,
  workspaces: readonly ExperimentWorkspaceOption[]
): ExperimentFilterFields {
  return {
    experimentCode: filters.experimentCode ?? "",
    query: filters.query ?? "",
    status: filters.status ?? "",
    schoolValue: orAll(filters.schoolId),
    workspaceValue: orAll(filters.teacherWorkspaceId),
    hypothesisValue: orAll(filters.hypothesis),
    schoolOptions: schoolOptions(workspaces),
    workspaceOptions: workspaceOptions(workspaces, filters.schoolId),
    hypothesisOptions: [
      { value: ALL_OPTION, label: "All hypotheses" },
      ...EXPERIMENT_HYPOTHESES.map((value) => ({ value, label: value })),
    ],
  };
}
