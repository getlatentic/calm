import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import { sectionMarksView, type StrategyFooter } from "@/features/self-study/services/sectionMarks";
import { assertNever } from "@/shared/lib/assertNever";

import { ChosenSection, DoneMark, MarkedSection } from "./SectionMarkParts";
import { Tag } from "./Tag";

type Props = {
  /** True for the section gaze left when the open check-in began. */
  lastRead: boolean;
  /** The support chosen in a check-in, when it is carried out in this section. */
  strategy: StrategyInNote | null;
  onFinish: (() => void) | undefined;
  children: ReactNode;
}

function StrategyEnd({ footer, onFinish }: { footer: StrategyFooter; onFinish: (() => void) | undefined }) {
  switch (footer.kind) {
    case "done":
      return <DoneMark />;
    case "finish":
      return (
        <Button size="sm" className="justify-self-start" onClick={onFinish} data-testid="finish-strategy">
          {footer.label}
        </Button>
      );
    case "none":
      return null;
    default:
      return assertNever(footer);
  }
}

/**
 * What the attention helper marks on a section of the note: where the learner was reading when a
 * check-in began, and the support they chose, with the way to say they have finished it right
 * where they are working rather than back in the chat.
 */
export function SectionMarks({ lastRead, strategy, onFinish, children }: Props) {
  const marks = sectionMarksView(lastRead, strategy, onFinish !== undefined);
  switch (marks.kind) {
    case "plain":
      return (
        <MarkedSection>
          {marks.lastRead && <Tag tone="warning">Last place you read</Tag>}
          {children}
        </MarkedSection>
      );
    case "chosen":
      return (
        <ChosenSection>
          <Tag tone="accent">{marks.tag}</Tag>
          {children}
          <StrategyEnd footer={marks.footer} onFinish={onFinish} />
        </ChosenSection>
      );
    default:
      return assertNever(marks);
  }
}
