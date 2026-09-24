import { LessonNoteManifest } from "../types";
import { NoteText } from "./NoteText";

/** The lesson note as the teacher reads it: one section per lesson step, in plan order. */
export function LessonNoteView({ manifest }: { manifest: LessonNoteManifest }) {
  return (
    <ol className="space-y-5">
      {manifest.sections.map((section, index) => (
        <li
          key={section.step_id}
          className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
            Step {index + 1}
          </p>
          <NoteText text={section.body} />
        </li>
      ))}
    </ol>
  );
}
