import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { usePagedQuery } from "@/shared/api/usePagedQuery";

import {
  getResearchLearnerExperimentContext,
  listResearchLearnerClasses,
  listResearchLearners,
  listResearchLearnerSchools,
  listResearchLearnerWorkspaces,
} from "../api";
import { chooseWorkspace, type DirectoryChoices, NO_CHOICES, resolveDirectoryFilters } from "../lib/directoryDefaults";

function useDirectoryChoices() {
  const [choices, setChoices] = useState<DirectoryChoices>(NO_CHOICES);
  return {
    choices,
    chooseSchool: (school: string) => setChoices((current) => ({ ...current, school })),
    chooseWorkspace: (workspace: string) => setChoices((current) => chooseWorkspace(current, workspace)),
    chooseClass: (next: string) => setChoices((current) => ({ ...current, class: next })),
    chooseGrade: (grade: string) => setChoices((current) => ({ ...current, grade })),
  };
}

function useFilterLists(schoolId: string) {
  const schoolsQuery = useQuery({ queryKey: ["researchLearnerSchools"], queryFn: listResearchLearnerSchools });
  const workspacesQuery = useQuery({
    queryKey: ["researchLearnerWorkspaces", schoolId || "all"],
    queryFn: () => listResearchLearnerWorkspaces(schoolId || undefined),
  });
  const classesQuery = useQuery({
    queryKey: ["researchLearnerClasses", schoolId || "all"],
    queryFn: () => listResearchLearnerClasses(schoolId || undefined),
  });
  return { schoolsQuery, workspaces: workspacesQuery.data ?? [], classes: classesQuery.data ?? [] };
}

/**
 * The admin's learner directory: its filters and one page of learners.
 *
 * Each filter shows what the admin chose or, until they choose, a default: the experiment's
 * school, workspace and class when one is named, and the class and year of the chosen workspace.
 * Choosing a workspace hands its class and year back to that default.
 */
export function useResearchLearnerDirectory({
  experimentId,
  workspaceId,
}: {
  experimentId?: null | string;
  workspaceId?: null | string;
}) {
  const { choices, ...choose } = useDirectoryChoices();
  const experimentContextQuery = useQuery({
    queryKey: ["researchLearnerExperimentContext", experimentId],
    queryFn: () => getResearchLearnerExperimentContext(experimentId ?? ""),
    enabled: Boolean(experimentId),
  });
  const context = experimentContextQuery.data;
  const { schoolId } = resolveDirectoryFilters({ choices, context, workspaces: [], workspaceParam: workspaceId });
  const lists = useFilterLists(schoolId);
  const filters = resolveDirectoryFilters({
    choices,
    context,
    workspaces: lists.workspaces,
    workspaceParam: workspaceId,
  });
  const { workspaceId: selectedWorkspaceId, grade, classId } = filters;

  const {
    query: learnersQuery,
    page,
    setPage,
  } = usePagedQuery({
    queryKey: ["researchLearnerList"],
    filters: [grade, classId],
    fetchPage: (next) => listResearchLearners({ grade, classId, page: next, pageSize: PAGE_SIZE }),
  });

  return {
    schoolId,
    selectedWorkspaceId,
    classId,
    grade,
    ...choose,
    ...lists,
    experimentContextQuery,
    learnersQuery,
    page,
    setPage,
  };
}
