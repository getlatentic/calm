import { apiFetch } from "@/shared/api/client";

import { LessonNoteDraft, MaterialSpecification } from "../types";

const DRAFTS = "/artefacts/lesson-note-drafts";

/** Every registered kind of material, with its specification. */
export const listMaterials = (): Promise<MaterialSpecification[]> =>
  apiFetch<MaterialSpecification[]>("/artefacts/materials");

/** The latest lesson-note draft for a lesson, or null when none has been made. */
export const latestLessonNoteDraft = (
  planVersionId: string,
): Promise<LessonNoteDraft | null> =>
  apiFetch<LessonNoteDraft | null>(
    `${DRAFTS}?plan_version_id=${encodeURIComponent(planVersionId)}`,
  );

export const getLessonNoteDraft = (
  artefactId: string,
): Promise<LessonNoteDraft> =>
  apiFetch<LessonNoteDraft>(`${DRAFTS}/${encodeURIComponent(artefactId)}`);

/** Draft a lesson note from the accepted plan. It stays pending until approved. */
export const createLessonNoteDraft = (
  planVersionId: string,
): Promise<LessonNoteDraft> =>
  apiFetch<LessonNoteDraft>(DRAFTS, {
    method: "POST",
    body: JSON.stringify({ plan_version_id: planVersionId }),
  });

/** Approve the draft as reviewed; a stale version is refused with 409. */
export const approveLessonNoteDraft = (
  artefactId: string,
  expectedVersion: number,
): Promise<LessonNoteDraft> =>
  apiFetch<LessonNoteDraft>(
    `${DRAFTS}/${encodeURIComponent(artefactId)}/approve`,
    {
      method: "POST",
      body: JSON.stringify({ expected_version: expectedVersion }),
    },
  );
