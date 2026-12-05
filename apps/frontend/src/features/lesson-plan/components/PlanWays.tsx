import type { ReactNode } from "react";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { RuledItem, RuledList } from "@/shared/components/ui/RuledList";
import { MutedText } from "@/shared/components/ui/Text";
import { Link } from "@/shared/router";

import { importPlanPath, reusePlanPath, writePlanPath } from "../lib/planPaths";

function WayText({ title, detail }: { detail: string; title: string; }) {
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
  action: ReactNode;
  detail: string;
  title: string;
}) {
  return (
    <RuledItem className="flex items-center gap-4 px-4 py-4">
      <WayText detail={detail} title={title} />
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
        action={<Button onClick={onGenerate}>Generate</Button>}
        detail="The agent writes it from the scheme of work."
        title="Generate with the agent"
      />
      <Way
        action={
          <Link className={quiet} href={importPlanPath(lessonPeriodId)}>
            Import
          </Link>
        }
        detail="Paste or upload your own plan."
        title="Import a plan document"
      />
      <Way
        action={
          <Link className={quiet} href={writePlanPath(lessonPeriodId)}>
            Write
          </Link>
        }
        detail="Fill it in yourself."
        title="Write it by hand"
      />
      <Way
        action={
          <Link className={quiet} href={reusePlanPath(lessonPeriodId)}>
            Choose
          </Link>
        }
        detail="Copy one you approved before."
        title="Reuse an approved plan"
      />
    </RuledList>
  );
}
