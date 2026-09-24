import { LessonNoteDraftManifest } from "../types";
import { NoteText } from "./NoteText";

/** The draft as the teacher reads it: one part per lesson step, in plan order. */
export function LessonNoteDraftView({
  manifest,
}: {
  manifest: LessonNoteDraftManifest;
}) {
  return (
    <ol className="space-y-5">
      {manifest.steps.map((step, index) => (
        <li
          key={step.step_id}
          className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5"
        >
          <header className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
              Step {index + 1}
            </p>
            <h3 className="text-base font-semibold text-(--ink)">
              {step.title}
            </h3>
            {step.objective_text ? (
              <p className="text-xs text-(--muted)">
                Objective: {step.objective_text}
              </p>
            ) : null}
          </header>

          <section className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-(--ink-2)">
              Teaching points
            </h4>
            <ul className="list-disc space-y-1 pl-5">
              {step.teaching_points.map((point, i) => (
                <li key={i}>
                  <NoteText text={point} />
                </li>
              ))}
            </ul>
          </section>

          {step.worked_examples.length > 0 ? (
            <section className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-(--ink-2)">
                Worked examples
              </h4>
              {step.worked_examples.map((example, i) => (
                <div key={i} className="rounded-lg bg-(--sunken) p-3">
                  <NoteText text={example.problem} />
                  <NoteText text={example.solution} />
                </div>
              ))}
            </section>
          ) : null}

          {step.class_questions.length > 0 ? (
            <section className="space-y-1">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-(--ink-2)">
                Questions to ask the class
              </h4>
              <ul className="space-y-2">
                {step.class_questions.map((item, i) => (
                  <li key={i}>
                    <NoteText text={item.question} />
                    <div className="text-xs text-(--muted)">
                      <NoteText text={`Expected: ${item.expected_answer}`} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-(--ink-2)">
              Board summary
            </h4>
            <NoteText text={step.board_summary} />
          </section>
        </li>
      ))}
    </ol>
  );
}
