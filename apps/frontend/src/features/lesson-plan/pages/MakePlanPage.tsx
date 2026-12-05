import { LiveThread } from "@/features/content-chat/LiveWork";
import { LessonConversations } from "@/features/lesson-home/components/LessonConversations";
import { Stack } from "@/shared/components/ui/Layout";
import { BackLink, PageTitle } from "@/shared/components/ui/NarrowPage";
import { RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { PlanWays } from "../components/PlanWays";
import { PlanWriting } from "../components/PlanWriting";
import { useMakePlan } from "../hooks/useMakePlan";

type MakePlan = ReturnType<typeof useMakePlan>;

/** The agent at work while it drafts; the lesson's chats otherwise. */
function MakePlanAgent({ make, lessonPeriodId }: { lessonPeriodId: string; make: MakePlan; }) {
  if (make.drafting) return <LiveThread events={make.lines} />;
  return <LessonConversations lessonPeriodId={lessonPeriodId} />;
}

/** The ways to make the lesson's plan, under the page's title. */
function PlanChoices({
  lessonPeriodId,
  onGenerate,
}: {
  lessonPeriodId: string;
  onGenerate: () => void;
}) {
  return (
    <Stack gap={5}>
      <BackLink href={`/app/lessons/${lessonPeriodId}`} size="xs">
        ‹ Overview
      </BackLink>
      <PageTitle
        subtitle="You read and approve it before any material is made."
        title="Make the lesson plan"
      />
      <PlanWays lessonPeriodId={lessonPeriodId} onGenerate={onGenerate} />
    </Stack>
  );
}

/** The plan as written so far while the agent drafts; the ways to make one otherwise. */
function MakePlanMain({ make, lessonPeriodId }: { lessonPeriodId: string; make: MakePlan; }) {
  if (make.drafting) return <PlanWriting outline={make.outline} title={make.planTitle} />;
  return <PlanChoices lessonPeriodId={lessonPeriodId} onGenerate={make.start} />;
}

/**
 * Where a lesson's plan is made: the agent writes it, or the teacher imports, writes or reuses one.
 * While the agent writes, the page waits for the plan and the panel shows the agent at work.
 * A draft already running for the lesson, from a page reloaded or left and come back to, shows as
 * it runs.
 */
export function MakePlanPage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const make = useMakePlan(lessonPeriodId);
  const agent = <MakePlanAgent lessonPeriodId={lessonPeriodId} make={make} />;

  return (
    <WorkspacePage panel={<RightPanel agent={agent} needs={[]} />}>
      <MakePlanMain lessonPeriodId={lessonPeriodId} make={make} />
    </WorkspacePage>
  );
}
