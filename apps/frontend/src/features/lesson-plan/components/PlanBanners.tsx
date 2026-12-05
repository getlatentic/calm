import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { StatusMark } from "@/shared/components/ui/StatusMark";
import { BodyText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

import {
  approvedNotice,
  closedNotice,
  type PlanStanding,
} from "../lib/planStanding";

const lessonHomeHref = (sessionId: string) => `/app/lessons/${sessionId}`;

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 bg-muted px-4 py-3 text-sm text-foreground">
      {children}
    </div>
  );
}

function LessonLink({
  sessionId,
  children,
}: {
  children: string;
  sessionId?: string;
}) {
  if (!sessionId) return null;
  return (
    <Link
      className={buttonVariants({ variant: "secondary", size: "sm" })}
      href={lessonHomeHref(sessionId)}
    >
      {children}
    </Link>
  );
}

export function ApprovedBanner({ plan }: { plan: PlanGenerationResponse }) {
  return (
    <Notice>
      <StatusMark kind="complete" />
      <span className="flex-1">{approvedNotice(plan.approved_at)}</span>
      <LessonLink sessionId={plan.session_id}>
        Make the class materials
      </LessonLink>
    </Notice>
  );
}

export function ClosedBanner({
  plan,
  standing,
}: {
  plan: PlanGenerationResponse;
  standing: "rejected" | "withdrawn";
}) {
  return (
    <Notice>
      <StatusMark kind={standing} />
      <span className="flex-1">{closedNotice(standing, plan.closed_at)}</span>
      <LessonLink sessionId={plan.session_id}>Open lesson</LessonLink>
    </Notice>
  );
}

export function ImportedNote() {
  return (
    <BodyText className="bg-muted px-4 py-3">Imported from your document.</BodyText>
  );
}

/** The one notice a plan's standing earns above its title. */
export function StandingNotice({
  plan,
  standing,
}: {
  plan: PlanGenerationResponse;
  standing: PlanStanding;
}) {
  switch (standing) {
    case "approved":
      return <ApprovedBanner plan={plan} />;
    case "open":
      return plan.run_metadata?.source === "document_import" ? (
        <ImportedNote />
      ) : null;
    case "rejected":
    case "withdrawn":
      return <ClosedBanner plan={plan} standing={standing} />;
    default:
      return assertNever(standing);
  }
}
