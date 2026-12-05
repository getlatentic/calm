import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { ReviewNoteReader } from "@calm/react";

import { AttentionAgent } from "@/shared/components/attention/AttentionAgent";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";

function NoteStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function NoteReading({ contentRef, children }: { contentRef: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return <div ref={contentRef}>{children}</div>;
}

/**
 * A student's revision note with the optional learning-support agent beside it. The page keeps the
 * section, so the agent can send the learner back to one (a reread) and always knows which one they
 * are in. The agent is off until the student sets it up, and starts once we know whose profile it
 * learns from, so what it learns is kept under the right student.
 */
export function ReviewNoteWithSupport({
  note,
  onDone,
  renderBandInsight,
}: {
  note: ReviewNoteManifest;
  onDone: () => void;
  renderBandInsight: (band: string) => ReactNode;
}) {
  const { studentId, isLoading } = useStudentAuth();
  const learnerKey = studentId ?? "anonymous";
  const content = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState(0);
  const manifest = useMemo(() => noteToManifest(note), [note]);
  const showAgent = note.steps.length > 0 && !isLoading;
  const current = note.steps[section]?.step_id ?? note.steps[0]?.step_id ?? "";

  const goToSection = (sectionId: string) => {
    const index = note.steps.findIndex((step) => step.step_id === sectionId);
    if (index >= 0) setSection(index);
    content.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const agent = { manifest, learnerKey, content, currentSectionId: current, onGoToSection: goToSection };

  return (
    <NoteStack>
      {showAgent && (
        <AttentionAgent key={learnerKey} {...agent} />
      )}
      <NoteReading contentRef={content}>
        <ReviewNoteReader sections={note.steps} section={section} onSectionChange={setSection} onDone={onDone} renderBandInsight={renderBandInsight} />
      </NoteReading>
    </NoteStack>
  );
}
