import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import {
  StudentPackResponse,
  artefactResponseToSummary,
  sortArtefactsByCreatedAt,
} from "@/features/student/lib/studentLessons";

const NO_PACKS: ReturnType<typeof artefactResponseToSummary>[] = [];

/**
 * A learner's revision-note packs, newest first. The learner endpoint returns approved packs only,
 * so a learner never sees one still waiting for the teacher.
 */
export const useStudentWorkspace = (studentId?: string | null) => {
  const packsQuery = useQuery({
    queryKey: ["studentWorkspaceArtefacts", studentId ?? null],
    queryFn: async () => {
      const packs = await apiFetch<StudentPackResponse[]>(`/artefacts/post-class-review-packs?learner_id=${studentId}`);
      return sortArtefactsByCreatedAt(packs.map(artefactResponseToSummary));
    },
    enabled: Boolean(studentId),
  });
  return { packsQuery, packs: packsQuery.data ?? NO_PACKS };
};
