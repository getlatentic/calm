import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

import { readiness } from "../lib/manualEntryView";
import { StickyBar } from "./StickyBar";

function IssuesTitle({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-warning">
      {children}
    </p>
  );
}

function IssueList({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
      {children}
    </ul>
  );
}

/** What stops an experiment's plan being created, listed above the bar. */
export function IssuesCard({ issues }: { issues: string[] }) {
  return (
    <Card className="border border-warning/30 bg-warning/30">
      <CardContent>
        <IssuesTitle>Before you can create the plan</IssuesTitle>
        <IssueList>
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </IssueList>
      </CardContent>
    </Card>
  );
}

function LeftToFill({ left, detail }: { detail: string; left: number; }) {
  return (
    <>
      <span className="font-semibold">{left} left to fill</span>
      <span className="sr-only">: {detail}</span>
    </>
  );
}

function BarStatus({ status }: { status: ReturnType<typeof readiness> }) {
  if (status.ready) return <>Ready to create</>;
  return <LeftToFill detail={status.detail} left={status.left} />;
}

/** The bar that stays under the form: what is left to fill, and the button that creates the plan. */
export function CreateBar({
  issues,
  creating,
  label,
  onCreate,
}: {
  creating: boolean;
  issues: string[];
  label: string;
  onCreate: () => void;
}) {
  const status = readiness(issues);
  const blocked = !status.ready;
  return (
    <StickyBar inset status={<BarStatus status={status} />}>
      <Button disabled={blocked} isLoading={creating} onClick={onCreate}>
        {label}
      </Button>
    </StickyBar>
  );
}
