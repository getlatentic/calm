import { apiFetch } from "@/shared/api/client";
import type { Page } from "@/shared/api/page";

import {
  ClassResponse,
  LearnerProfile,
  ResearchSchoolOption,
  ResearchWorkspaceOption,
} from "./types";

type ExperimentContextEnvelope = {
  experiment: {
    experiment_id: string;
    experiment_code: string;
    lesson_title?: string | null;
    school_id?: string | null;
    class_id?: string | null;
    teacher_workspace_id: string;
  };
};

/** The schools the learner directory's filter offers: the newest 100, the most the API sends at once. */
export const listResearchLearnerSchools = async () =>
  (await apiFetch<Page<ResearchSchoolOption>>("/school/schools?page=1&page_size=100")).items;

const schoolQuery = (schoolId?: string): string => (schoolId ? `?school_id=${schoolId}` : "");

/** Lists classes for a selected school. */
export const listResearchLearnerClasses = async (schoolId?: string) =>
  apiFetch<ClassResponse[]>(`/school/classes${schoolQuery(schoolId)}`);

/** Lists researcher-visible workspaces for context filtering. */
export const listResearchLearnerWorkspaces = async (schoolId?: string) =>
  apiFetch<ResearchWorkspaceOption[]>(
    `/experiments/workspaces${schoolQuery(schoolId)}`
  );

/** Loads experiment context so the learner directory can be opened from a study lane. */
export const getResearchLearnerExperimentContext = async (experimentId: string) =>
  apiFetch<ExperimentContextEnvelope>(`/experiments/${experimentId}`).then(
    (response) => ({
      experiment_id: response.experiment.experiment_id,
      experiment_code: response.experiment.experiment_code,
      lesson_title: response.experiment.lesson_title ?? null,
      school_id: response.experiment.school_id ?? null,
      class_id: response.experiment.class_id ?? null,
      teacher_workspace_id: response.experiment.teacher_workspace_id,
    })
  );

/** Lists learners for the research directory. */
export const listResearchLearners = async (filters: {
  grade?: string;
  classId?: string;
  /** Unset, the first 100: a whole class. */
  page?: number;
  pageSize?: number;
}) => {
  const params = new URLSearchParams();
  if (filters.grade) params.set("grade", filters.grade);
  if (filters.classId) params.set("class_id", filters.classId);
  params.set("page", String(filters.page ?? 1));
  params.set("page_size", String(filters.pageSize ?? 100));
  return apiFetch<Page<LearnerProfile>>(`/learners?${params.toString()}`);
};
