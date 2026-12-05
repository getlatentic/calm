import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";
import { makeRequest } from "@/features/lesson-chat/lib/notMade";
import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { useFollowJob } from "@/shared/hooks/useFollowJob";
import { useRouter } from "@/shared/router";

import { planPath } from "../lib/planPaths";
import { useDraftingProgress } from "./useDraftingProgress";

/** The job that drafts a lesson's plan, as the server names its kind. */
const DRAFT_KIND = "lesson_plans.generate";

/**
 * Making a lesson's plan: whether the agent is drafting it, what it has written so far, and how to
 * ask it to start. The server's job for the draft outlives the page; the page follows it, and
 * moves to the plan once the job has made one.
 */
export function useMakePlan(lessonPeriodId: string) {
  const router = useRouter();
  const { lesson } = useLessonHome(lessonPeriodId);
  const draft = useFollowJob(DRAFT_KIND, `lesson:${lessonPeriodId}`, (job) => {
    const planId = job?.result?.plan_id;
    if (job?.state === "succeeded" && typeof planId === "string") {
      router.replace(planPath(planId));
    }
  });
  const { lines, outline } = useDraftingProgress(lessonPeriodId, draft.running);

  return {
    drafting: draft.running,
    lines,
    outline,
    planTitle: lesson?.title ?? "Lesson plan",
    // The agent writes the plan in the lesson's chat, like every other material.
    start: () => router.push(lessonChatAsking(lessonPeriodId, makeRequest("Lesson plan"))),
  };
}
