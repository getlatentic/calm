import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import type { ArtefactSummary } from "@/features/student/lib/studentLessons";

import {
  listAssessmentStatus,
  listMyClassLessons,
  listPackStatuses,
  listSubmissions,
} from "@/features/student/api/exitAssessment";
import {
  buildSubjects,
  type SyllabusFacts,
} from "@/features/student/lib/syllabus";

export type {
  LessonStatus,
  SubjectSyllabus,
  SyllabusLesson,
} from "@/features/student/lib/syllabus";

/**
 * The student's syllabus, grouped by subject. Lessons come from the approved lesson
 * plans for their own class (deduped per week+title); each lesson's status is derived from
 * whether the student has submitted its exit assessment and whether an approved review
 * pack exists for them (see `lessonStatus`).
 */
/** The student's lessons, submissions and pack statuses, each as its own query. */
function useSyllabusQueries(studentId: null | string) {
  const enabled = Boolean(studentId);
  const lessonsQuery = useQuery({
    queryKey: ["studentSyllabus", studentId],
    queryFn: listMyClassLessons,
    enabled,
  });
  const submissionsQuery = useQuery({
    queryKey: ["studentSubmissions", studentId],
    queryFn: studentId ? () => listSubmissions(studentId) : skipToken,
  });
  const packStatusesQuery = useQuery({
    queryKey: ["studentPackStatuses", studentId],
    queryFn: studentId ? () => listPackStatuses(studentId) : skipToken,
  });
  return { lessonsQuery, submissionsQuery, packStatusesQuery };
}

/** Which of the lessons have a released assessment: this gates the "take assessment" call to action. */
function useReleasedVersions(versionIds: readonly string[]) {
  const releaseQuery = useQuery({
    queryKey: ["studentAssessmentStatus", [...versionIds].sort((a, b) => a.localeCompare(b))],
    queryFn: () => listAssessmentStatus([...versionIds]),
    enabled: versionIds.length > 0,
  });
  return useMemo(
    () =>
      new Set(
        (releaseQuery.data ?? []).filter((row) => row.released).map((row) => row.plan_version_id)
      ),
    [releaseQuery.data]
  );
}

export const useStudentSyllabus = (
  studentId: null | string,
  packs: ArtefactSummary[]
) => {
  const { lessonsQuery, submissionsQuery, packStatusesQuery } = useSyllabusQueries(studentId);
  const versionIds = useMemo(
    () => (lessonsQuery.data ?? []).map((lesson) => lesson.version_id),
    [lessonsQuery.data]
  );
  const releasedVersions = useReleasedVersions(versionIds);

  const facts = useMemo<SyllabusFacts>(
    () => ({
      packByVersion: new Map(packs.filter((pack) => pack.plan_version_id).map((pack) => [pack.plan_version_id, pack])),
      packStatusByVersion: new Map((packStatusesQuery.data ?? []).map((row) => [row.plan_version_id, row.review_status])),
      submittedVersions: new Set((submissionsQuery.data ?? []).map((row) => row.plan_version_id)),
      releasedVersions,
    }),
    [packs, packStatusesQuery.data, submissionsQuery.data, releasedVersions]
  );
  const subjects = useMemo(() => buildSubjects(lessonsQuery.data ?? [], facts), [lessonsQuery.data, facts]);

  return { lessonsQuery, submissionsQuery, packStatusesQuery, subjects };
};
