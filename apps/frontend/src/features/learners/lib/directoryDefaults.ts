import type { ResearchLearnerExperimentContext, ResearchWorkspaceOption } from "../types";

/** What the admin picked in each filter; null until they pick. */
export type DirectoryChoices = {
  class: null | string;
  grade: null | string;
  school: null | string;
  workspace: null | string;
};

export const NO_CHOICES: DirectoryChoices = { school: null, workspace: null, class: null, grade: null };

export type DirectoryFilters = { classId: string; grade: string; schoolId: string; workspaceId: string };

type DirectorySource = {
  choices: DirectoryChoices;
  context: ResearchLearnerExperimentContext | undefined;
  workspaceParam: null | string | undefined;
  workspaces: readonly ResearchWorkspaceOption[];
};

const schoolFor = ({ choices, context }: DirectorySource): string => choices.school ?? context?.school_id ?? "";

function workspaceFor({ choices, context, workspaceParam }: DirectorySource): string {
  const param = workspaceParam?.length ? workspaceParam : undefined;
  const named = param ?? context?.teacher_workspace_id ?? "";
  return choices.workspace ?? named;
}

function classFor(
  source: DirectorySource,
  workspace: ResearchWorkspaceOption | undefined,
  workspaceId: string,
): string {
  if (source.choices.class !== null) {
    return source.choices.class;
  }
  if (workspace) {
    return workspace.class_id;
  }
  return workspaceId ? "" : (source.context?.class_id ?? "");
}

/** Each filter shows what was chosen or, until then, the experiment's school, workspace and class and the chosen workspace's year. */
export function resolveDirectoryFilters(source: DirectorySource): DirectoryFilters {
  const workspaceId = workspaceFor(source);
  const workspace = source.workspaces.find((each) => each.teacher_workspace_id === workspaceId);
  return {
    schoolId: schoolFor(source),
    workspaceId,
    classId: classFor(source, workspace, workspaceId),
    grade: source.choices.grade ?? workspace?.grade_level ?? "",
  };
}

/** Choosing a workspace hands its class and year back to that workspace's own. */
export const chooseWorkspace = (choices: DirectoryChoices, workspace: string): DirectoryChoices => ({
  ...choices,
  workspace,
  class: null,
  grade: null,
});
