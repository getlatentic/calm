import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";
import { Stack } from "@/shared/components/ui/Layout";
import { Status } from "@/shared/components/ui/StatusMark";
import { BodyText, MutedText } from "@/shared/components/ui/Text";
import { ReasonAction } from "@/shared/components/workspace/ReasonAction";
import type { NeedsItem } from "@/shared/components/workspace/RightPanel";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { makePlanPath, writePlanPath } from "../lib/planPaths";
import { planChecks } from "../lib/planChecks";
import { dayOf, type PlanStanding } from "../lib/planStanding";

export type PlanClosing = {
  run: (reason: string) => void;
  isPending: boolean;
  error: string | null;
};

type Deciding = {
  approve: () => void;
  isApproving: boolean;
  closing: PlanClosing;
  go: (href: string) => void;
};

/** The agent's checks, then the way to decide. Approving also queues the class test. */
function decisionOf(
  plan: PlanGenerationResponse,
  { approve, isApproving, closing }: Deciding,
): NeedsItem {
  return {
    id: "approve",
    title: "Approve the plan?",
    detail: "Approving also makes the class test.",
    body: (
      <Stack gap={2}>
        {planChecks(plan.unmet_requirements).map((check) => (
          <Status key={check.text} kind={check.status}>
            {check.text}
          </Status>
        ))}
        <MutedText size="xs" className="text-muted-foreground/70">
          Select text in a step to ask the agent to change it.
        </MutedText>
      </Stack>
    ),
    actions: ({ openAgent }) => (
      <>
        <ReasonAction
          verb="Reject"
          note="Rejecting discards this draft. It stays in the lesson's history with your reason."
          isPending={closing.isPending}
          error={closing.error}
          onSubmit={closing.run}
        />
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

/** The way on from a plan that was discarded or taken back. */
function whatNextOf(
  plan: PlanGenerationResponse,
  standing: "rejected" | "withdrawn",
  go: (href: string) => void,
): NeedsItem {
  const sessionId = plan.session_id;
  const withdrawn = standing === "withdrawn";
  return {
    id: "what-next",
    title: withdrawn
      ? "Approval withdrawn. What next?"
      : "Plan rejected. What next?",
    detail: `${withdrawn ? "Withdrawn" : "Rejected"}${dayOf(plan.closed_at)}`,
    body: plan.closed_reason ? (
      <BodyText className="bg-muted px-3 py-2">{plan.closed_reason}</BodyText>
    ) : null,
    actions: sessionId ? (
      <>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => go(writePlanPath(sessionId))}
        >
          Write it by hand
        </Button>
        <Button size="sm" onClick={() => go(makePlanPath(sessionId))}>
          Write a new version
        </Button>
      </>
    ) : undefined,
  };
}

/** What waits for the teacher beside the plan: a decision, the way on, or nothing once approved. */
export function planNeeds(
  plan: PlanGenerationResponse,
  standing: PlanStanding,
  deciding: Deciding,
): NeedsItem[] {
  switch (standing) {
    case "approved":
      return [];
    case "open":
      return [decisionOf(plan, deciding)];
    case "rejected":
    case "withdrawn":
      return [whatNextOf(plan, standing, deciding.go)];
    default:
      return assertNever(standing);
  }
}
