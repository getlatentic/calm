import { forwardRef, type ReactNode } from "react";

import type { StudySession } from "@/features/self-study/api/selfStudy";

import { NoteColumn, NoteScroll, NoteTitle, StickyPanel } from "./NotePaneParts";

type Props = {
  session: StudySession;
  /** Shown under the title instead of the lesson: the start screen, or the wait while writing. */
  before?: ReactNode;
  /** Focus support's panel, kept above the lesson while studying. */
  panel?: ReactNode;
  /** The lesson itself. */
  children?: ReactNode;
}

/** The lesson's page: its title, then either what comes before it or the lesson with the panel above. */
export const NotePane = forwardRef<HTMLDivElement, Props>(({ session, before, panel, children }, ref) => {
  const lessonBody = before ?? (
    <>
      {panel && <StickyPanel>{panel}</StickyPanel>}
      {children}
    </>
  );
  return (
    <NoteScroll scrollRef={ref}>
      <NoteColumn>
        <NoteTitle>{session.title}</NoteTitle>
        {lessonBody}
      </NoteColumn>
    </NoteScroll>
  );
});
