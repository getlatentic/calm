import type { ReactNode } from "react";

import { Link } from "@/shared/router";

import { ExperimentSummary } from "../lib/experiments";
import { numbered } from "../lib/journeyDeck";
import { buildLessonPrepSteps, LessonPrepStatus, StudentNoteProgress } from "../services/lessonPrep";

const STATUS_STYLE: Record<LessonPrepStatus, { label: string; labelClass: string; ring: string }> = {
  done: { ring: "border-success bg-success/10 text-success", label: "Done", labelClass: "text-success" },
  current: { ring: "border-primary bg-accent text-primary", label: "Now", labelClass: "text-primary" },
  auto: {
    ring: "border-border bg-card text-muted-foreground",
    label: "Preparing…",
    labelClass: "text-muted-foreground",
  },
  upcoming: {
    ring: "border-border bg-card text-muted-foreground/70",
    label: "Later",
    labelClass: "text-muted-foreground/70",
  },
};

type Step = ReturnType<typeof buildLessonPrepSteps>[number];

function StepNumber({ step, number }: { number: number; step: Step }) {
  const marker = step.status === "done" ? "✓" : number;
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${STATUS_STYLE[step.status].ring}`}
    >
      {marker}
    </span>
  );
}

function StepBody({ children }: { children: ReactNode }) {
  return <div className="flex-1 border-b border-border/60 pb-3">{children}</div>;
}

function StepHeading({ step }: { step: Step }) {
  const style = STATUS_STYLE[step.status];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-semibold text-foreground">{step.title}</p>
      <span className={`text-[11px] font-semibold tracking-wide uppercase ${style.labelClass}`}>{style.label}</span>
    </div>
  );
}

function StepDetail({ children }: { children: ReactNode }) {
  return <p className="mt-0.5 text-xs text-muted-foreground">{children}</p>;
}

function OpenStepLink({ href }: { href: string }) {
  return (
    <Link className="mt-1 inline-block text-xs font-semibold text-primary hover:underline" href={href}>
      Open this step →
    </Link>
  );
}

function StepRow({ step, number }: { number: number; step: Step }) {
  return (
    <li className="flex gap-3">
      <StepNumber number={number} step={step} />
      <StepBody>
        <StepHeading step={step} />
        <StepDetail>{step.detail}</StepDetail>
        {step.href && <OpenStepLink href={step.href} />}
      </StepBody>
    </li>
  );
}

/**
 * Read-only map of the teacher's lesson-preparation workflow for one lesson:
 * the ordered steps (plan → revision note → assessment → students) and where each
 * one currently stands. The research conditions run in the background and are
 * never shown here. Actions for the active step live in the cards below this.
 *
 * `studentNotes` counts this lesson's students with a note of their own and those awaiting
 * the teacher's approval — it drives the two per-student steps.
 */
export function LessonPrepChecklist({
  experiment,
  studentNotes = { made: 0, awaiting: 0 },
  assessment = { ready: false, sent: false },
}: {
  assessment?: { ready: boolean; sent: boolean };
  experiment: ExperimentSummary;
  studentNotes?: StudentNoteProgress;
}) {
  const steps = buildLessonPrepSteps(experiment, studentNotes, assessment);

  return (
    <ol className="space-y-3">
      {numbered(steps).map(({ item, number }) => (
        <StepRow key={item.title} number={number} step={item} />
      ))}
    </ol>
  );
}
