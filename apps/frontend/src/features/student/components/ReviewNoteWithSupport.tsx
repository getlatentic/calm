import { ReviewNoteReader } from "@calm/react";
import { type ReactNode, type RefObject, useMemo, useRef, useState } from "react";

import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";

import { useStudentAuth } from "@/features/student/context/StudentContext";
import { AttentionAgent } from "@/shared/components/attention/AttentionAgent";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";

function NoteStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function NoteReading({ contentRef, children }: { children: ReactNode; contentRef: RefObject<HTMLDivElement | null> }) {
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
  const current = note.steps.at(section)?.step_id ?? note.steps.at(0)?.step_id ?? "";

  const goToSection = (sectionId: string) => {
    const index = note.steps.findIndex((step) => step.step_id === sectionId);
    if (index >= 0) {
      setSection(index);
    }
    content.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const agent = { manifest, learnerKey, content, currentSectionId: current, onGoToSection: goToSection };

  return (
    <NoteStack>
      {showAgent && <AttentionAgent key={learnerKey} {...agent} />}
      <NoteReading contentRef={content}>
        <ReviewNoteReader
          renderBandInsight={renderBandInsight}
          section={section}
          sections={note.steps}
          onDone={onDone}
          onSectionChange={setSection}
        />
      </NoteReading>
    </NoteStack>
  );
}
