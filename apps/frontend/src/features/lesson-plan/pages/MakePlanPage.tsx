import { LiveThread } from "@/features/content-chat/LiveWork";
import { LessonConversations } from "@/features/lesson-home/components/LessonConversations";
import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { useFollowJob } from "@/shared/hooks/useFollowJob";
import { RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { Link, useRouter } from "@/shared/router";

import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";
import { makeRequest } from "@/features/lesson-chat/lib/notMade";

import { PlanWriting } from "../components/PlanWriting";
import { PlanWays } from "../components/PlanWays";
import { useDraftingProgress } from "../hooks/useDraftingProgress";
import { planPath } from "../lib/planPaths";

/** The job that drafts a lesson's plan, as the server names its kind. */
const DRAFT_KIND = "lesson_plans.generate";

/**
 * Where a lesson's plan is made: the agent writes it, or the teacher imports, writes or reuses one.
 * While the agent writes, the page waits for the plan and the panel shows the agent at work.
 * A draft already running for the lesson, from a page reloaded or left and come back to, shows as
 * it runs.
 */
export function MakePlanPage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const router = useRouter();
  const { lesson } = useLessonHome(lessonPeriodId);
  // The server's job for this lesson's draft outlives the page; the page follows it.
  const draft = useFollowJob(DRAFT_KIND, `lesson:${lessonPeriodId}`, (job) => {
    const planId = job?.result?.plan_id;
    if (job?.state === "succeeded" && typeof planId === "string") router.replace(planPath(planId));
  });
  const drafting = draft.running;
  const { lines, outline } = useDraftingProgress(lessonPeriodId, drafting);

  // The agent writes the plan in the lesson's chat, like every other material.
  const start = () => router.push(lessonChatAsking(lessonPeriodId, makeRequest("Lesson plan")));

  const agent = drafting ? (
    <LiveThread events={lines} />
  ) : (
    <LessonConversations lessonPeriodId={lessonPeriodId} />
  );

  return (
    <WorkspacePage panel={<RightPanel needs={[]} agent={agent} />}>
      {drafting ? (
        <PlanWriting title={lesson?.title ?? "Lesson plan"} outline={outline} />
      ) : (
        <div className="flex flex-col gap-5">
          <Link
            href={`/app/lessons/${lessonPeriodId}`}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            ‹ Overview
          </Link>
          <header className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold text-foreground">
              Make the lesson plan
            </h1>
            <p className="text-xs text-muted-foreground">
              You read and approve it before any material is made.
            </p>
          </header>
          <PlanWays lessonPeriodId={lessonPeriodId} onGenerate={start} />
        </div>
      )}
    </WorkspacePage>
  );
}
