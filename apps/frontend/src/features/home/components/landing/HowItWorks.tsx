import type { ReactNode } from "react";

import { CheckIcon } from "lucide-react";

import { Section } from "@/shared/components/site/Section";
import { Card, CardContent } from "@/shared/components/ui/card";

const STEPS = [
  {
    title: "Pick an objective",
    body: "An objective from your curriculum's scheme of work.",
    approved: false,
  },
  {
    title: "Make the lesson plan",
    body: "Write it, import yours, or let CALM draft it.",
    approved: true,
  },
  {
    title: "Review class materials",
    body: "CALM writes the lesson note and class test from your plan.",
    approved: true,
  },
  {
    title: "Review learner notes",
    body: "Each learner's class test decides what their note covers.",
    approved: true,
  },
];

const NUMBERED_STEPS = STEPS.map((step, index) => ({
  ...step,
  number: index + 1,
  hasConnector: index > 0,
}));

function StepList({ children }: { children: ReactNode }) {
  return <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</ol>;
}

function StepConnector() {
  return (
    <span
      data-connector
      aria-hidden="true"
      className="absolute top-10 -left-4 hidden h-px w-4 origin-left bg-primary/25 lg:block"
    />
  );
}

function StepItem({ hasConnector, children }: { children: ReactNode; hasConnector: boolean }) {
  return (
    <li data-reveal className="relative" data-testid="how-it-works-step">
      {hasConnector && <StepConnector />}
      {children}
    </li>
  );
}

function StepCard({ children }: { children: ReactNode }) {
  return (
    <Card className="h-full shadow-(--shadow)">
      <CardContent className="flex flex-col">{children}</CardContent>
    </Card>
  );
}

function StepNumber({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 place-items-center rounded-full bg-accent font-serif text-base font-semibold text-primary"
    >
      {children}
    </span>
  );
}

function StepTitle({ children }: { children: ReactNode }) {
  return <h3 className="mt-5 text-lg font-semibold text-foreground">{children}</h3>;
}

function StepBody({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{children}</p>;
}

function ApprovalMark() {
  return (
    <p className="mt-auto inline-flex items-center gap-1.5 self-start pt-5 text-sm font-semibold text-success">
      <CheckIcon aria-hidden="true" className="size-4" />
      You approve
    </p>
  );
}

export function HowItWorks() {
  return (
    <Section id="how-it-works" lede="Nothing reaches a learner until you approve it." title="How CALM works">
      <StepList>
        {NUMBERED_STEPS.map((step) => (
          <StepItem key={step.title} hasConnector={step.hasConnector}>
            <StepCard>
              <StepNumber>{step.number}</StepNumber>
              <StepTitle>{step.title}</StepTitle>
              <StepBody>{step.body}</StepBody>
              {step.approved && <ApprovalMark />}
            </StepCard>
          </StepItem>
        ))}
      </StepList>
    </Section>
  );
}
