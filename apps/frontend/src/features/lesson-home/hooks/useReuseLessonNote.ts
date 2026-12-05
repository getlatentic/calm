import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { reuseLessonNote } from "@/features/content/api/reuseNote";
import { useLessonContent } from "@/features/content/hooks/useContent";
import type { PlanSource } from "@/features/lesson-plan/api/reusePlan";
import { useRouter } from "@/shared/router";

import { useLessonHome } from "./useLessonHome";

export type NoteOrigin = "lesson" | "evaluation";

export type ReuseLessonNote = ReturnType<typeof useReuseLessonNote>;

/** The lesson note being picked to copy onto this lesson's plan, and the copying of it. */
export function useReuseLessonNote(lessonPeriodId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const home = useLessonHome(lessonPeriodId);
  const [origin, setOrigin] = useState<NoteOrigin>("lesson");
  const [source, setSource] = useState<PlanSource | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const sourceVersion = source?.kind === "version" ? source.planVersionId : null;
  const notes = (useLessonContent(sourceVersion).data ?? []).filter(
    (item) => item.type === "lesson-note" && item.level === "class",
  );

  const copy = useMutation({
    mutationFn: (sourceId: string) => reuseLessonNote(sourceId, home.planVersionId as string),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
      router.push(`/app/content/${result.content_id}`);
    },
  });

  return {
    needsApprovedPlan: home.planVersionId === null && !home.isLoading,
    origin,
    chosen,
    notes,
    hasSourceLesson: sourceVersion !== null,
    copy,
    chooseOrigin: (next: NoteOrigin) => {
      setOrigin(next);
      setSource(null);
      setChosen(null);
      copy.reset();
    },
    chooseSource: (next: PlanSource | null) => {
      setSource(next);
      setChosen(null);
      copy.reset();
    },
    chooseNote: setChosen,
    chooseEvaluationNote: (id: string) => {
      setChosen(id);
      copy.reset();
    },
  };
}
