import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export type PlanVersionSummary = {
  approved_at?: string;
  approved_by?: string;
  artefact_id?: string;
  created_at: string;
  day_index?: number;
  grade: string;
  plan_id: string;
  session_id: string;
  /** How the version came to be: `generated`, `manual`, `revised`, `document_import`. */
  source_type?: null | string;
  status: string;
  subject: string;
  subtopic?: string;
  term?: string;
  topic?: string;
  version_id: string;
  week?: number;
};

export const useSessionPlans = (sessionId?: string) =>
  useQuery({
    queryKey: ["sessionPlans", sessionId],
    queryFn: async () => {
      if (!sessionId) {
        return [];
      }
      // List versions filtered strictly by session_id
      return apiFetch<PlanVersionSummary[]>(`/artefacts/lesson-plans?session_id=${sessionId}&limit=50`);
    },
    enabled: !!sessionId,
  });
