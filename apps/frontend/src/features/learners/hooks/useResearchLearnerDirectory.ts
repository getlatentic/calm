import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { usePagedQuery } from "@/shared/api/usePagedQuery";

import {
  getResearchLearnerExperimentContext,
  listResearchLearnerClasses,
  listResearchLearnerSchools,
  listResearchLearners,
  listResearchLearnerWorkspaces,
} from "../api";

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
  experimentId?: string | null;
  workspaceId?: string | null;
}) {
  const [schoolChoice, setSchoolChoice] = useState<string | null>(null);
  const [workspaceChoice, setWorkspaceChoice] = useState<string | null>(null);
  const [classChoice, setClassChoice] = useState<string | null>(null);
  const [gradeChoice, setGradeChoice] = useState<string | null>(null);

  const experimentContextQuery = useQuery({
    queryKey: ["researchLearnerExperimentContext", experimentId],
    queryFn: () => getResearchLearnerExperimentContext(experimentId ?? ""),
    enabled: Boolean(experimentId),
  });
  const context = experimentContextQuery.data;
  const schoolId = schoolChoice ?? context?.school_id ?? "";

  const schoolsQuery = useQuery({ queryKey: ["researchLearnerSchools"], queryFn: listResearchLearnerSchools });
  const workspacesQuery = useQuery({
    queryKey: ["researchLearnerWorkspaces", schoolId || "all"],
    queryFn: () => listResearchLearnerWorkspaces(schoolId || undefined),
  });
  const classesQuery = useQuery({
    queryKey: ["researchLearnerClasses", schoolId || "all"],
    queryFn: () => listResearchLearnerClasses(schoolId || undefined),
  });

  const workspaces = workspacesQuery.data ?? [];
  const selectedWorkspaceId = workspaceChoice ?? (workspaceId || context?.teacher_workspace_id || "");
  const selectedWorkspace = workspaces.find((workspace) => workspace.teacher_workspace_id === selectedWorkspaceId);
  const classId = classChoice ?? selectedWorkspace?.class_id ?? (selectedWorkspaceId ? "" : (context?.class_id ?? ""));
  const grade = gradeChoice ?? selectedWorkspace?.grade_level ?? "";

  const { query: learnersQuery, page, setPage } = usePagedQuery({
    queryKey: ["researchLearnerList"],
    filters: [grade, classId],
    fetchPage: async (next) => {
      const response = await listResearchLearners({ grade, classId, page: next, pageSize: PAGE_SIZE });
      return { items: response.data, total: response.total, page: response.page, page_size: response.page_size };
    },
  });

  const chooseWorkspace = (next: string) => {
    setWorkspaceChoice(next);
    setClassChoice(null);
    setGradeChoice(null);
  };

  return {
    schoolId,
    chooseSchool: setSchoolChoice,
    selectedWorkspaceId,
    chooseWorkspace,
    classId,
    chooseClass: setClassChoice,
    grade,
    chooseGrade: setGradeChoice,
    schoolsQuery,
    experimentContextQuery,
    workspaces,
    classes: classesQuery.data ?? [],
    learnersQuery,
    page,
    setPage,
  };
}
