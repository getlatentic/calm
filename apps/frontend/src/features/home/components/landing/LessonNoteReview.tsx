import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

const TABS = ["Plan", "Note", "Slides", "Class test"].map((name) => ({
  name,
  current: name === "Note",
}));

const TAB_CLASS = {
  current: "border border-b-0 border-border bg-card text-foreground",
  other: "text-muted-foreground",
} as const;

function PreviewBox({ className, children }: { children: ReactNode; className: string }) {
  return (
    <div data-hero-card aria-hidden="true" className={`w-full max-w-[500px] ${className}`}>
      {children}
    </div>
  );
}

function PreviewCard({ children }: { children: ReactNode }) {
  return (
    <Card className="overflow-hidden border-primary/25 shadow-(--shadow-lift)">
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function TabRow({ children }: { children: ReactNode }) {
  return <div className="flex gap-1 border-b border-border bg-background px-4 pt-3">{children}</div>;
}

function Tab({ current, children }: { children: ReactNode; current: boolean }) {
  const stateClass = current ? TAB_CLASS.current : TAB_CLASS.other;
  return <span className={`rounded-t-lg px-3 py-2 text-sm font-semibold ${stateClass}`}>{children}</span>;
}

function NoteBar({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-3">{children}</div>;
}

function NoteName({ children }: { children: ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

function ReviewBadge({ children }: { children: ReactNode }) {
  return (
    <span className="shrink-0 rounded-full border border-primary/25 bg-accent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-primary">
      {children}
    </span>
  );
}

function NoteText({ children }: { children: ReactNode }) {
  return <div className="space-y-3 px-6 py-5 text-[15px] leading-relaxed text-foreground">{children}</div>;
}

function ObjectiveLine({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-accent px-3 py-2 text-sm text-primary">{children}</p>;
}

function DecisionBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-border bg-background px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
      {children}
    </div>
  );
}

function DecisionButtons({ children }: { children: ReactNode }) {
  return <span className="flex gap-2">{children}</span>;
}

/**
 * The teacher's review of a generated lesson note, as CALM asks for it (ContentDecision). The
 * note text is an illustration of the objective.
 */
export function LessonNoteReview({ className = "" }: { className?: string }) {
  return (
    <PreviewBox className={className}>
      <PreviewCard>
        <TabRow>
          {TABS.map((tab) => (
            <Tab key={tab.name} current={tab.current}>
              {tab.name}
            </Tab>
          ))}
        </TabRow>
        <NoteBar>
          <NoteName>Lesson note · Mixed fractions</NoteName>
          <ReviewBadge>Ready for review</ReviewBadge>
        </NoteBar>
        <NoteText>
          <ObjectiveLine>Objective: convert improper fractions to mixed fractions and vice versa</ObjectiveLine>
          <p className="font-semibold">Worked example</p>
          <p>
            To write 7/4 as a mixed fraction, divide 7 by 4. It goes 1 time with 3 left over, so{" "}
            <span className="whitespace-nowrap">7/4 = 1 3/4</span>.
          </p>
          <p className="font-semibold">Practice</p>
          <p>Write 9/2 and 11/3 as mixed fractions.</p>
        </NoteText>
        <DecisionBar>
          <NoteName>Approve the lesson note?</NoteName>
          <DecisionButtons>
            <span className={buttonVariants({ variant: "outline" })}>Ask for changes</span>
            <span className={buttonVariants()}>Approve</span>
          </DecisionButtons>
        </DecisionBar>
      </PreviewCard>
    </PreviewBox>
  );
}
