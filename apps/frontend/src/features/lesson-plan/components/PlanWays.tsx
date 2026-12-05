import type { ReactNode } from "react";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { RuledItem, RuledList } from "@/shared/components/ui/RuledList";
import { MutedText } from "@/shared/components/ui/Text";
import { Link } from "@/shared/router";

import { importPlanPath, reusePlanPath, writePlanPath } from "../lib/planPaths";

function WayText({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="min-w-0 flex-1">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <MutedText>{detail}</MutedText>
    </div>
  );
}

function Way({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action: ReactNode;
}) {
  return (
    <RuledItem className="flex items-center gap-4 px-4 py-4">
      <WayText title={title} detail={detail} />
      {action}
    </RuledItem>
  );
}

/** The four ways to make a lesson's plan: the agent writes it, or the teacher brings it. */
export function PlanWays({
  lessonPeriodId,
  onGenerate,
}: {
  lessonPeriodId: string;
  onGenerate: () => void;
}) {
  const quiet = buttonVariants({ variant: "secondary" });
  return (
    <RuledList filled>
      <Way
        title="Generate with the agent"
        detail="The agent writes it from the scheme of work."
        action={<Button onClick={onGenerate}>Generate</Button>}
      />
      <Way
        title="Import a plan document"
        detail="Paste or upload your own plan."
        action={
          <Link href={importPlanPath(lessonPeriodId)} className={quiet}>
            Import
          </Link>
        }
      />
      <Way
        title="Write it by hand"
        detail="Fill it in yourself."
        action={
          <Link href={writePlanPath(lessonPeriodId)} className={quiet}>
            Write
          </Link>
        }
      />
      <Way
        title="Reuse an approved plan"
        detail="Copy one you approved before."
        action={
          <Link href={reusePlanPath(lessonPeriodId)} className={quiet}>
            Choose
          </Link>
        }
      />
    </RuledList>
  );
}
