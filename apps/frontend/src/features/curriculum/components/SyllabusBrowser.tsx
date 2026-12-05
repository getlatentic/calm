import { assertNever } from "@/shared/lib/assertNever";

import type { SessionPick } from "../lib/syllabusView";

import { useSyllabus } from "../hooks/useSyllabus";
import { type SyllabusEditing, type SyllabusInteraction, SyllabusWeek } from "./SyllabusWeek";

type SyllabusBrowserProps = Partial<SyllabusEditing> & {
  onSessionSelect: (session: SessionPick) => void;
  selectedSessionId?: string;
  tcsId?: string;
};

function SyllabusPlaceholder() {
  return (
    <div aria-label="Loading the syllabus" className="animate-pulse space-y-4" role="status">
      {[1, 2, 3].map((placeholder) => (
        <div key={placeholder} className="h-20 rounded-xl bg-muted/20" />
      ))}
    </div>
  );
}

function NoSyllabus() {
  return (
    <p className="rounded-xl border-2 border-dashed border-muted p-8 text-center text-muted-foreground">
      No curriculum found for this course/term.
    </p>
  );
}

/** The weeks of a class's syllabus, each opening to its lessons; with editing buttons when asked. */
export const SyllabusBrowser = ({ tcsId, onSessionSelect, selectedSessionId, ...actions }: SyllabusBrowserProps) => {
  const syllabus = useSyllabus(tcsId, selectedSessionId);
  const editing: SyllabusEditing = { ...actions, isEditable: actions.isEditable ?? false };
  const interaction: SyllabusInteraction = { selectedSessionId, onSessionSelect, editing };

  switch (syllabus.kind) {
    case "empty":
      return <NoSyllabus />;
    case "loading":
      return <SyllabusPlaceholder />;
    case "weeks":
      return (
        <div className="space-y-3 p-1">
          {syllabus.weeks.map((week) => (
            <SyllabusWeek key={week.id} interaction={interaction} syllabus={syllabus} week={week} />
          ))}
        </div>
      );
    default:
      return assertNever(syllabus);
  }
};
