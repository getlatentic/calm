import { ContentConversation } from "@/features/content-chat/ContentChat";
import { Button, buttonClass } from "@/shared/components/ui/Button";
import { Status, StatusMark } from "@/shared/components/ui/StatusMark";
import { RightPanel, type NeedsItem } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { Link, useRouter } from "@/shared/router";

import { SessionPlanView } from "../components/SessionPlanView";
import { usePlanGenerator, type PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { useTextSelection } from "../hooks/useTextSelection";
import { planChecks } from "../lib/planChecks";

const lessonHomeHref = (sessionId: string) => `/research/teacher/lessons/${sessionId}`;

function metaOf(plan: PlanGenerationResponse): string {
  const { week, subject, grade, term } = plan.session_plan;
  return [week != null ? `Week ${week}` : null, subject, grade, term].filter(Boolean).join(" · ");
}

/** The agent's checks, then the way to decide. Approving also queues the class test. */
function decisionOf(plan: PlanGenerationResponse, approve: () => void, isApproving: boolean): NeedsItem {
  return {
    id: "approve",
    title: "Approve the plan?",
    detail: "Approving also makes the class test.",
    body: (
      <div className="flex flex-col gap-2">
        {planChecks(plan.unmet_requirements).map((check) => (
          <Status key={check.text} kind={check.status}>
            {check.text}
          </Status>
        ))}
        <p className="text-xs text-(--faint)">Select text in a step to ask the agent to change it.</p>
      </div>
    ),
    actions: ({ openAgent }) => (
      <>
        <Button size="sm" variant="secondary" onClick={openAgent}>
          Ask for changes
        </Button>
        <Button size="sm" isLoading={isApproving} onClick={approve}>
          Approve
        </Button>
      </>
    ),
  };
}

/** A lesson plan as a document, with the decision and the agent beside it. */
export function PlanPage({ planId }: { planId: string }) {
  const router = useRouter();
  const { planData, approve, isApproving, isFetching, approveError } = usePlanGenerator(planId);
  const { selection, clear } = useTextSelection();

  if (!planData) {
    return (
      <p className="px-8 py-6 text-sm text-(--ink-2)">{isFetching ? "Loading the plan…" : "This plan was not found."}</p>
    );
  }
  const approved = planData.version_status === "approved";
  const sessionId = planData.session_id;
  const { subtopic, topic } = planData.session_plan;

  const panel = (
    <RightPanel
      key={approved ? "approved" : "draft"}
      defaultTab={approved ? "agent" : "needs"}
      needs={approved ? [] : [decisionOf(planData, () => approve(planData.version_id), isApproving)]}
      agent={<ContentConversation contentId={planData.plan_id} open highlight={selection} onSent={clear} />}
    />
  );

  return (
    <WorkspacePage panel={panel}>
      <div className="flex flex-col gap-5">
        {approved ? (
          <div className="flex items-center gap-3 bg-(--sunken) px-4 py-3 text-sm text-(--ink)">
            <StatusMark kind="complete" />
            <span className="flex-1">
              Approved{planData.approved_at ? ` ${planData.approved_at.slice(0, 10)}` : ""}. The class materials are
              made from it on the lesson page.
            </span>
            {sessionId ? (
              <Link href={lessonHomeHref(sessionId)} className={buttonClass({ variant: "secondary", size: "sm" })}>
                Open lesson
              </Link>
            ) : null}
          </div>
        ) : null}

        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold text-(--ink)">{subtopic ?? topic ?? "Lesson plan"}</h1>
            <p className="text-xs text-(--ink-2)">{metaOf(planData)}</p>
          </div>
          {sessionId ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => router.push(`/research/teacher/lesson-plan/new?session_id=${sessionId}&regenerate=1`)}
            >
              Regenerate
            </Button>
          ) : null}
        </header>

        {approveError ? <p className="text-sm text-(--danger)">{approveError.message}</p> : null}

        <SessionPlanView sessionPlan={planData.session_plan} />
      </div>
    </WorkspacePage>
  );
}
