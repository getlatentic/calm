import { forwardRef, useState, type ReactNode } from "react";
import { ReviewNoteReader, ReviewNoteSectionCard, type ReviewNoteSection } from "@calm/react";

import type { StudySession } from "@/features/self-study/api/selfStudy";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

import { PitchLine } from "./PitchLine";
import { SectionMarks } from "./SectionMarks";

type View = "note" | "slides";

interface Props {
  session: StudySession;
  section: number;
  onSectionChange: (index: number) => void;
  /** The attention helper's panel, shown above the note while reading. */
  panel?: ReactNode;
  /** The section gaze left when a check-in began. */
  lastRead?: string | null;
  /** A support the learner chose that is carried out in the note. */
  strategy?: StrategyInNote | null;
  onFinishStrategy?: () => void;
}

/**
 * The note beside the chat: as one scrolling page, or one section per slide. While it is being
 * written the finished sections show and the rest wait as outlines.
 */
export const NotePane = forwardRef<HTMLDivElement, Props>(function NotePane({ session, section, onSectionChange, panel, lastRead = null, strategy = null, onFinishStrategy }, ref) {
  const [view, setView] = useState<View>("note");
  const writing = session.status === "writing";
  const waiting = Math.max(0, (session.sections_total ?? 0) - session.steps.length);
  return (
    <div ref={ref} className="relative flex min-w-0 flex-1 flex-col gap-4 bg-surface px-6 py-6 lg:min-h-0 lg:overflow-y-auto lg:px-10" data-testid="note-pane">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-ink-2">Self-study note</span>
        {session.status === "ready" ? (
          <div role="group" aria-label="View" className="flex rounded-lg bg-sunken p-0.5 text-xs">
            {(["note", "slides"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`rounded-md px-2.5 py-1 capitalize ${view === option ? "bg-surface font-medium text-ink shadow-sm" : "text-ink-2"}`}
              >
                {option}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold text-ink">{session.title}</h1>
        <p className="text-[13px] text-ink-2">
          Written for you from your class's lesson{session.sections_total ? ` · ${session.sections_total} sections` : ""}
        </p>
      </header>
      <PitchLine band={session.overall_band} correct={session.questions_correct} total={session.questions_total} />
      {panel ? <div className="sticky -top-6 z-10 -mx-2 bg-surface px-2 py-2">{panel}</div> : null}
      {view === "slides" && session.status === "ready" ? (
        <ReviewNoteReader sections={session.steps} section={section} onSectionChange={onSectionChange} />
      ) : (
        <Sections
          steps={session.steps}
          waiting={writing ? Math.max(waiting, session.sections_total ? 0 : 1) : 0}
          lastRead={lastRead}
          strategy={strategy}
          onFinishStrategy={onFinishStrategy}
        />
      )}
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
        <div key={step.step_id} data-section-index={index}>
          <SectionMarks lastRead={lastRead === step.step_id} strategy={strategy?.sectionId === step.step_id ? strategy : null} onFinish={onFinishStrategy}>
            <ReviewNoteSectionCard section={step} index={index} showBand={false} />
          </SectionMarks>
        </div>
      ))}
      {Array.from({ length: waiting }, (_, index) => (
        <div key={`waiting-${index}`} className="grid gap-2 rounded-2xl border border-line bg-bg p-5" aria-hidden>
          <span className="h-3 w-1/3 animate-pulse rounded-full bg-line" />
          <span className="h-2.5 w-4/5 animate-pulse rounded-full bg-line/70" />
          <span className="h-2.5 w-3/5 animate-pulse rounded-full bg-line/70" />
        </div>
      ))}
      {waiting > 0 ? <p className="text-xs text-accent-deep">Writing…</p> : null}
    </div>
  );
}
