import { forwardRef, type ReactNode } from "react";

import type { StudySession } from "@/features/self-study/api/selfStudy";

interface Props {
  session: StudySession;
  /** Shown under the title instead of the lesson: the start screen, or the wait while writing. */
  before?: ReactNode;
  /** Focus support's panel, kept above the lesson while studying. */
  panel?: ReactNode;
  /** The lesson itself. */
  children?: ReactNode;
}

/** The lesson's page: its title, then either what comes before it or the lesson with the panel above. */
export const NotePane = forwardRef<HTMLDivElement, Props>(function NotePane({ session, before, panel, children }, ref) {
  return (
    <div ref={ref} className="relative min-w-0 flex-1 bg-bg lg:min-h-0 lg:overflow-y-auto" data-testid="note-pane">
      <div className="mx-auto grid w-full max-w-[45rem] content-start gap-5 px-4 py-6 sm:px-6 lg:py-8">
        <h1 className="text-2xl font-semibold text-ink" data-enter="start">
          {session.title}
        </h1>
        {before ?? (
          <>
            {panel ? <div className="sticky top-0 z-10 -mx-2 bg-bg px-2 py-2">{panel}</div> : null}
            {children}
          </>
        )}
      </div>
    </div>
  );
});
