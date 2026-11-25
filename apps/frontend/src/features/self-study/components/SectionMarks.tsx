import type { ReactNode } from "react";
import { CheckIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

interface Props {
  /** True for the section gaze left when the open check-in began. */
  lastRead: boolean;
  /** The support chosen in a check-in, when it is carried out in this section. */
  strategy: StrategyInNote | null;
  onFinish: (() => void) | undefined;
  children: ReactNode;
}

const CHOSEN: Partial<Record<StrategyInNote["support"], string>> = {
  worked_example: "a worked example",
  reread_section: "reread this section",
  practice: "a practice question",
  hint: "a hint",
};

const DONE_LABEL: Partial<Record<StrategyInNote["support"], string>> = {
  worked_example: "I’ve worked through it",
  reread_section: "I’ve reread it",
};

/**
 * What the attention helper marks on a section of the note: where the learner was reading when a
 * check-in began, and the support they chose, with the way to say they have finished it right
 * where they are working rather than back in the chat.
 */
export function SectionMarks({ lastRead, strategy, onFinish, children }: Props) {
  if (strategy === null) {
    return (
      <div className="grid gap-2">
        {lastRead ? <Tag tone="warning">Last place you read</Tag> : null}
        {children}
      </div>
    );
  }
  const done = DONE_LABEL[strategy.support];
  return (
    <div className="grid gap-3 rounded-[1.25rem] bg-accent-soft p-2.5 ring-1 ring-accent/60" data-testid="strategy-in-note">
      <Tag tone="accent">You chose this: {CHOSEN[strategy.support] ?? strategy.label}</Tag>
      {children}
      {strategy.finished ? (
        <p className="flex items-center gap-1.5 px-1 text-[13px] font-medium text-success-ink">
          <CheckIcon className="size-4" aria-hidden />
          Done
        </p>
      ) : done !== undefined && onFinish !== undefined ? (
        <Button size="sm" className="justify-self-start" onClick={onFinish} data-testid="finish-strategy">
          {done}
        </Button>
      ) : null}
    </div>
  );
}

function Tag({ tone, children }: { tone: "warning" | "accent"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 justify-self-start rounded-full px-2.5 py-0.5 text-xs font-medium",
        tone === "warning" ? "bg-warning-tint text-warning-ink" : "bg-surface text-accent-deep",
      )}
    >
      <span className={cn("size-1.5 rounded-full", tone === "warning" ? "bg-warning" : "bg-accent")} aria-hidden />
      {children}
    </span>
  );
}
