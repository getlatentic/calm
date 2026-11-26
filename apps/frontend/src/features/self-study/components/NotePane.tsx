import { forwardRef, type ReactNode } from "react";
import { ReviewNoteSectionCard, type ReviewNoteSection } from "@calm/react";

import type { StudySession } from "@/features/self-study/api/selfStudy";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

import { SectionMarks } from "./SectionMarks";

interface Props {
  session: StudySession;
  /** Shown under the title instead of the sections: the start screen, or the wait while writing. */
  before?: ReactNode;
  /** Focus support's panel, kept above the sections while studying. */
  panel?: ReactNode;
  /** The section gaze left when a check-in began. */
  lastRead?: string | null;
  /** A support the learner chose that is carried out in the lesson. */
  strategy?: StrategyInNote | null;
  onFinishStrategy?: () => void;
}

/** The lesson: its title, then either what comes before it or its sections with the panel above. */
export const NotePane = forwardRef<HTMLDivElement, Props>(function NotePane({ session, before, panel, lastRead = null, strategy = null, onFinishStrategy }, ref) {
  const writing = session.status === "writing";
  const waiting = Math.max(0, (session.sections_total ?? 0) - session.steps.length);
  return (
    <div ref={ref} className="relative min-w-0 flex-1 bg-bg lg:min-h-0 lg:overflow-y-auto" data-testid="note-pane">
      <div className="mx-auto grid w-full max-w-[45rem] content-start gap-5 px-4 py-6 sm:px-6 lg:py-8">
        <h1 className="text-2xl font-semibold text-ink" data-enter="start">
          {session.title}
        </h1>
        {before ?? (
          <>
            {panel ? <div className="sticky top-0 z-10 -mx-2 bg-bg px-2 py-2">{panel}</div> : null}
            <Sections
              steps={session.steps}
              waiting={writing ? Math.max(waiting, session.sections_total ? 0 : 1) : 0}
              lastRead={lastRead}
              strategy={strategy}
              onFinishStrategy={onFinishStrategy}
            />
          </>
        )}
      </div>
    </div>
  );
});

interface SectionsProps {
  steps: ReviewNoteSection[];
  waiting: number;
  lastRead: string | null;
  strategy: StrategyInNote | null;
  onFinishStrategy: (() => void) | undefined;
}

function Sections({ steps, waiting, lastRead, strategy, onFinishStrategy }: SectionsProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {steps.map((step, index) => (
        <div key={step.step_id} data-section-index={index} data-enter="section">
          <SectionMarks lastRead={lastRead === step.step_id} strategy={strategy?.sectionId === step.step_id ? strategy : null} onFinish={onFinishStrategy}>
            <ReviewNoteSectionCard section={step} index={index} showBand={false} />
          </SectionMarks>
        </div>
      ))}
      {Array.from({ length: waiting }, (_, index) => (
        <div key={`waiting-${index}`} className="grid gap-2 rounded-2xl border border-line bg-surface p-5" aria-hidden>
          <span className="h-3 w-1/3 animate-pulse rounded-full bg-line" />
          <span className="h-2.5 w-4/5 animate-pulse rounded-full bg-line/70" />
          <span className="h-2.5 w-3/5 animate-pulse rounded-full bg-line/70" />
        </div>
      ))}
      {waiting > 0 ? <p className="text-xs text-accent-deep">Writing…</p> : null}
    </div>
  );
}
