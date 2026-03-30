import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import {
  StudyPackSummary,
  SubjectFilterOption,
  filterPacksBySubject,
  getSubjectOptions,
  sortPacksByCreatedAt,
} from "@/features/student/lib/studentLessons";

// Optional: accept a forced student ID (e.g. from context)
export const useStudentWorkspace = (forcedStudentId?: string | null) => {
  // If we have a forced ID (auth mode), we don't need to fetch the list.
  // We assume the context/page handles the student fetching/verification.
  const resolvedStudentId = forcedStudentId ?? null;

  // Only fetch packs if we have an ID
  const packsQuery = useQuery({
    queryKey: ["studentWorkspacePacks", resolvedStudentId],
    queryFn: () =>
      apiFetch<StudyPackSummary[]>(
        `/compiler/study-packs?student_id=${resolvedStudentId}`
      ),
    enabled: Boolean(resolvedStudentId),
  });

  const [subjectFilter, setSubjectFilter] = useState("all");
  const subjectOptions = useMemo<SubjectFilterOption[]>(
    () => getSubjectOptions(packsQuery.data ?? []),
    [packsQuery.data]
  );
  const activeSubject = useMemo(() => {
    if (subjectOptions.find((option) => option.value === subjectFilter)) {
      return subjectFilter;
    }
    return "all";
  }, [subjectFilter, subjectOptions]);

  const packs = useMemo(
    () => sortPacksByCreatedAt(packsQuery.data ?? []),
    [packsQuery.data]
  );
  const filteredPacks = useMemo(
    () => filterPacksBySubject(packs, activeSubject),
    [packs, activeSubject]
  );

  return {
    selectedStudentId: resolvedStudentId ?? "",
    packsQuery,
    packs: filteredPacks,
    subjectOptions,
    subjectFilter: activeSubject,
    setSubjectFilter,
  };
};
