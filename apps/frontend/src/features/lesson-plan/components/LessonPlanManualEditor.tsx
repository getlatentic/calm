import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";

import type { EditableSessionPlan } from "../api/manualEdit";

const fieldClass =
  "w-full border border-(--line-2) bg-(--surface) px-3 py-2 text-sm text-(--ink) outline-none focus:border-(--accent)";
const sectionClass = "space-y-3 border-t border-(--line) pt-5";
const labelClass =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-(--muted)";

type Step = {
  step_id: string;
  title: string;
  content: string;
  [key: string]: unknown;
};

type Objective = {
  lesson_objective_id: string;
  objective_text: string;
  [key: string]: unknown;
};

/**
 * Focused manual editor for the *text* of a lesson plan: objectives, entry
 * behaviour, instructional materials, references, and each step's title +
 * summary. Deliberately does NOT expose the structured blocks (worked examples,
 * practice, KC types) — those carry strict cross-field validators, so steering
 * them is left to the AI feedback loop. Curriculum objectives stay read-only
 * (curriculum-bound).
 *
 * Holds a local draft; Save hands the full edited plan back to the parent, which
 * persists it as a new version.
 */
export function LessonPlanManualEditor({
  sessionPlan,
  onSave,
  onCancel,
  isSaving,
  error,
}: {
  sessionPlan: EditableSessionPlan;
  onSave: (next: EditableSessionPlan) => void;
  onCancel: () => void;
  isSaving: boolean;
  error?: string | null;
}) {
  const [draft, setDraft] = useState<EditableSessionPlan>(() =>
    structuredClone(sessionPlan),
  );

  const objectives = (draft.lesson_plan_objectives ?? []) as Objective[];
  const steps = (draft.steps ?? []) as unknown as Step[];

  const patch = (next: Partial<EditableSessionPlan>) =>
    setDraft((current) => ({ ...current, ...next }));

  const setObjectiveText = (index: number, text: string) => {
    const updated = objectives.map((objective, i) =>
      i === index ? { ...objective, objective_text: text } : objective,
    );
    patch({ lesson_plan_objectives: updated } as Partial<EditableSessionPlan>);
  };

  const setStepField = (
    index: number,
    key: "title" | "content",
    value: string,
  ) => {
    const updated = steps.map((step, i) =>
      i === index ? { ...step, [key]: value } : step,
    );
    patch({ steps: updated } as unknown as Partial<EditableSessionPlan>);
  };

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p className={labelClass}>Lesson plan objectives</p>
        {objectives.length === 0 ? (
          <p className="text-xs italic text-(--muted)">No objectives.</p>
        ) : (
          objectives.map((objective, index) => (
            <textarea
              key={objective.lesson_objective_id}
              rows={2}
              className={fieldClass}
              value={objective.objective_text}
              onChange={(event) => setObjectiveText(index, event.target.value)}
            />
          ))
        )}
      </section>

      <StringListEditor
        label="Entry behaviour"
        items={draft.entry_behaviour ?? []}
        onChange={(items) => patch({ entry_behaviour: items })}
      />
      <StringListEditor
        label="Instructional materials"
        items={draft.instructional_materials ?? []}
        onChange={(items) => patch({ instructional_materials: items })}
      />
      <StringListEditor
        label="References"
        items={draft.references ?? []}
        onChange={(items) => patch({ references: items })}
      />

      <section className={sectionClass}>
        <p className={labelClass}>Steps</p>
        <div className="space-y-4">
          {steps.map((step, index) => (
            <div
              key={step.step_id}
              className="space-y-2 border border-(--line-2) p-3"
            >
              <input
                className={fieldClass}
                value={step.title}
                onChange={(event) =>
                  setStepField(index, "title", event.target.value)
                }
                placeholder="Step title"
              />
              <textarea
                rows={3}
                className={fieldClass}
                value={step.content}
                onChange={(event) =>
                  setStepField(index, "content", event.target.value)
                }
                placeholder="Step summary"
              />
            </div>
          ))}
        </div>
      </section>

      {error ? <p className="text-sm text-(--danger-ink)">{error}</p> : null}

      <div className="flex items-center gap-3">
        <Button isLoading={isSaving} onClick={() => onSave(draft)}>
          Save edits
        </Button>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-(--ink-2) underline-offset-2 hover:text-(--ink) hover:underline"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Edit a list of free-text strings: per-row edit + remove, plus an add field. */
function StringListEditor({
  label,
  items,
  onChange,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const [draftNew, setDraftNew] = useState("");
  return (
    <section className={sectionClass}>
      <p className={labelClass}>{label}</p>
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            className={fieldClass}
            value={item}
            onChange={(event) =>
              onChange(
                items.map((value, i) =>
                  i === index ? event.target.value : value,
                ),
              )
            }
          />
          <button
            type="button"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
            className="shrink-0 text-xs text-(--muted) hover:text-(--danger)"
          >
            remove
          </button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <input
          className={fieldClass}
          value={draftNew}
          placeholder={`Add ${label.toLowerCase()}…`}
          onChange={(event) => setDraftNew(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && draftNew.trim()) {
              onChange([...items, draftNew.trim()]);
              setDraftNew("");
            }
          }}
        />
        <button
          type="button"
          onClick={() => {
            if (!draftNew.trim()) return;
            onChange([...items, draftNew.trim()]);
            setDraftNew("");
          }}
          className="shrink-0 text-xs font-semibold text-(--accent-deep) hover:underline"
        >
          add
        </button>
      </div>
    </section>
  );
}
