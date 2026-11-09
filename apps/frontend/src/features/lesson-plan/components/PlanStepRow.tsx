import { ContentBlockRenderer } from "@/shared/components/renderer/ContentBlockRenderer";
import { ExplanationBlock } from "@/shared/components/renderer/ExplanationBlock";
import { RichText } from "@/shared/components/renderer/RichText";
import type {
  ContentBlock,
  LessonStepStructured,
} from "@/shared/types/lesson-schema";

const OVERLINE =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)";

function Activities({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className={OVERLINE}>{label}</h4>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, at) => (
          <li key={at} className="flex gap-2 text-sm text-(--ink)">
            <span aria-hidden="true" className="text-(--ink-2)">
              ▪
            </span>
            <span className="prose max-w-none">
              <RichText text={item} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One step: its title and length, what the teacher does beside what the students do, and its content on request. */
export function PlanStepRow({ step }: { step: LessonStepStructured }) {
  const minutes = step.duration_minutes ?? step.estimated_minutes;
  const teacher =
    step.activities?.filter((a) => a.who === "teacher").map((a) => a.what) ??
    [];
  const students =
    step.activities?.filter((a) => a.who === "student").map((a) => a.what) ??
    [];
  const narrative = step.content?.trim();
  const blocks = step.blocks ?? [];

  return (
    <section
      id={`step-${step.step_id}`}
      data-step-id={step.step_id}
      className="flex flex-col gap-4 py-6"
    >
      <header className="flex items-baseline justify-between gap-4">
        <h3 className="text-base font-semibold text-(--ink)">{step.title}</h3>
        {minutes != null ? (
          <span className="text-xs text-(--faint)">{minutes} min</span>
        ) : null}
      </header>
      <div className="grid gap-6 sm:grid-cols-2">
        <Activities label="Teacher" items={teacher} />
        <Activities label="Students" items={students} />
      </div>
      {narrative || blocks.length > 0 ? (
        <details className="group">
          <summary className="cursor-pointer text-xs font-semibold text-(--ink-2) hover:text-(--ink)">
            Lesson content for this step
          </summary>
          <div className="mt-3 flex flex-col gap-3 border-l-2 border-(--line) pl-4">
            {narrative ? (
              <ExplanationBlock
                block={{
                  id: `${step.step_id}-content`,
                  type: "explanation",
                  content: narrative,
                }}
              />
            ) : null}
            {blocks.map((block: ContentBlock, at: number) => (
              <div key={block.id || `block-${at}`} data-block-id={block.id}>
                <ContentBlockRenderer block={block} />
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}
