import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";

import type { PlanReading } from "../lib/boardPages";

export type Approval = {
  approving: boolean;
  onApprove: () => void;
  problem: null | string;
};

export type ReviewSheet = {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** Bottom on a phone, where the sheet covers the screen; right beside the board otherwise. */
  side: "bottom" | "right";
};

const SHEET_SIZE: Record<ReviewSheet["side"], string> = {
  bottom: "h-[90dvh] rounded-t-2xl",
  right: "sm:max-w-md",
};

function PlanHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">{children}</h3>;
}

function PlanSteps({ reading }: { reading: PlanReading }) {
  return (
    <ol className="flex flex-col gap-4">
      {reading.steps.map((step) => (
        <li key={step.id} className="border-l-2 border-foreground/60 pl-3">
          <span className="block font-mono text-[0.7rem] tracking-wide text-muted-foreground uppercase">
            {step.heading}
          </span>
          <span className="block text-sm font-semibold">{step.title}</span>
          {step.detail && <MutedText size="xs">{step.detail}</MutedText>}
        </li>
      ))}
    </ol>
  );
}

function ApproveAction({ approved, approval }: { approval: Approval; approved: boolean }) {
  if (approved) {
    return <MutedText>This plan is approved.</MutedText>;
  }
  return (
    <Button disabled={approval.approving} onClick={approval.onApprove}>
      Approve plan
    </Button>
  );
}

/**
 * The whole plan, read before it is approved: approving is a teaching decision, so it sits under
 * the steps it approves rather than beside a summary.
 */
export function PlanReview({
  reading,
  sheet,
  approval,
}: {
  approval: Approval;
  reading: PlanReading;
  sheet: ReviewSheet;
}) {
  return (
    <Sheet open={sheet.open} onOpenChange={sheet.onOpenChange}>
      <SheetContent className={SHEET_SIZE[sheet.side]} side={sheet.side}>
        <SheetHeader>
          <SheetTitle>Lesson plan</SheetTitle>
          <SheetDescription>{reading.title}</SheetDescription>
        </SheetHeader>
        <section className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4">
          {reading.objective && (
            <div>
              <PlanHeading>Objective</PlanHeading>
              <p className="text-sm">{reading.objective}</p>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <PlanHeading>{reading.stepsHeading}</PlanHeading>
            <PlanSteps reading={reading} />
          </div>
        </section>
        <SheetFooter>
          {approval.problem && <ErrorText>{approval.problem}</ErrorText>}
          <ApproveAction approval={approval} approved={reading.approved} />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
