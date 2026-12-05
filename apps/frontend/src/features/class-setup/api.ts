import { apiFetch } from "@/shared/api/client";

/** A curriculum a class can be set up from, with the terms its scheme of work covers. */
export type Curriculum = { course_id: string; grade_level_id: string; name: string; terms: string[]; };

export type ClassSetup = { course_id: string; name: string; term: string };

export const getCurricula = () => apiFetch<Curriculum[]>("/curricula");

export const addClass = (workspaceId: string, setup: ClassSetup) =>
  apiFetch<{ teaching_workspace_id: string }>(`/workspaces/${workspaceId}/classes`, {
    method: "POST",
    body: JSON.stringify(setup),
  });

export type SubjectSetup = { course_id: string; term: string };

export const addSubject = (workspaceId: string, classId: string, setup: SubjectSetup) =>
  apiFetch<{ teaching_workspace_id: string }>(
    `/workspaces/${workspaceId}/classes/${classId}/subjects`,
    { method: "POST", body: JSON.stringify(setup) },
  );
