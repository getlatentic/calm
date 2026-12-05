import { apiFetch } from "@/shared/api/client";
import { PAGE_SIZE, type Page } from "@/shared/api/page";

import {
  CreateResearchLearnerRequest,
  SchoolDetails,
  CreateSchoolWorkspaceRequest,
  ResearchLearnerList,
  ResearchSchool,
  SchoolClass,
  SchoolSetupCatalog,
  SchoolSetupWorkspace,
  TeacherOption,
} from "./types";

/** One page of real schools, newest first; teachers' own workspaces are not listed. */
export const listResearchSchools = async (page: number) =>
  apiFetch<Page<ResearchSchool>>(`/school/schools?kind=school&page=${page}&page_size=${PAGE_SIZE}`);

/** Creates a new school. */
export const createResearchSchool = async (payload: SchoolDetails) =>
  apiFetch<ResearchSchool>("/school/schools", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Loads a single school for the selected-school setup page. */
export const getResearchSchool = async (schoolId: string) =>
  apiFetch<ResearchSchool>(`/school/schools/${schoolId}`);

/** Updates a single school from the selected-school setup page. */
export const updateResearchSchool = async (
  schoolId: string,
  payload: SchoolDetails
) =>
  apiFetch<ResearchSchool>(`/school/schools/${schoolId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

/** Loads the researcher setup catalog. */
export const getSchoolSetupCatalog = async () =>
  apiFetch<SchoolSetupCatalog>("/school/setup/catalog");

const schoolQuery = (schoolId?: string) => (schoolId ? `?school_id=${schoolId}` : "");

/** Lists setup workspaces for the selected school. */
export const listSchoolSetupWorkspaces = async (schoolId?: string) =>
  apiFetch<SchoolSetupWorkspace[]>(
    `/school/setup/workspaces${schoolQuery(schoolId)}`
  );

/** Creates a school workspace assignment. */
export const createSchoolSetupWorkspace = async (
  payload: CreateSchoolWorkspaceRequest
) =>
  apiFetch<SchoolSetupWorkspace>("/school/setup/workspaces", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Onboards a teacher so they can be assigned a workspace. */
export const createTeacher = async (payload: {
  full_name: string;
  email: string;
  code: string;
}) =>
  apiFetch<TeacherOption>("/school/teachers", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Lists classes scoped to the selected school. */
export const listSchoolClasses = async (schoolId?: string) =>
  apiFetch<SchoolClass[]>(`/school/classes${schoolQuery(schoolId)}`);

/** Creates a basic learner record and assigns it to a class. */
export const createResearchLearner = async (
  payload: CreateResearchLearnerRequest
) =>
  apiFetch("/learners", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Lists learners scoped to a single class for the selected-school page. */
export const listResearchLearners = async (classId?: string) => {
  const scope = classId ? `class_id=${classId}&` : "";
  return apiFetch<ResearchLearnerList>(`/learners?${scope}page=1&page_size=100`);
};
