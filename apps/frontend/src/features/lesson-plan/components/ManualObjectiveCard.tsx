import type {
  CurriculumObjectiveOption,
  KcType,
  ObjectiveDraft,
} from "../manualDraft";

const fieldClass =
  "w-full border border-(--line-2) bg-(--surface) px-3 py-2 text-sm text-(--ink) outline-none focus:border-(--accent)";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.14em] text-(--muted)";

const KC_TYPES: { value: KcType; label: string }[] = [
  { value: "concept", label: "Concept (definition / idea)" },
  { value: "procedure", label: "Procedure (step-by-step method)" },
  { value: "representation", label: "Representation (diagram / number line / table)" },
];

/**
 * Edit one lesson objective and its instructional content. A concept objective
 * needs only an explanation; a procedure/representation objective also captures a
 * worked example. A practice item is always captured (it drives the evaluation
 * step). Mirrors the SessionPlan block requirements so the assembled plan is valid.
 */
export function ManualObjectiveCard({
  objective,
  index,
  curriculumOptions,
  onChange,
  onRemove,
}: {
  objective: ObjectiveDraft;
  index: number;
  curriculumOptions: CurriculumObjectiveOption[];
  onChange: (next: ObjectiveDraft) => void;
  onRemove: () => void;
}) {
  const patch = (next: Partial<ObjectiveDraft>) => onChange({ ...objective, ...next });
  const needsWorkedExample = objective.kcType !== "concept";

  return (
    <div className="space-y-3 border border-(--line-2) p-4">
      <div className="flex items-center justify-between">
        <p className={labelClass}>Objective {index + 1}</p>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs text-(--muted) hover:text-(--danger)"
        >
          remove
        </button>
      </div>

      <label className="block space-y-1">
        <span className={labelClass}>Curriculum objective</span>
        <select
          className={fieldClass}
          value={objective.curriculumObjectiveId}
          onChange={(event) => patch({ curriculumObjectiveId: event.target.value })}
        >
          <option value="">— map to a curriculum objective —</option>
          {curriculumOptions.map((option) => (
            <option key={option.curriculum_objective_id} value={option.curriculum_objective_id}>
              {option.objective_order}. {option.objective_text}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <span className={labelClass}>Objective (what the learner will be able to do)</span>
        <textarea
          rows={2}
          className={fieldClass}
          value={objective.objectiveText}
          onChange={(event) => patch({ objectiveText: event.target.value })}
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className={labelClass}>Type</span>
          <select
            className={fieldClass}
            value={objective.kcType}
            onChange={(event) => patch({ kcType: event.target.value as KcType })}
          >
            {KC_TYPES.map((kc) => (
              <option key={kc.value} value={kc.value}>
                {kc.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Focus (the specific skill or idea)</span>
          <input
            className={fieldClass}
            value={objective.kcFocus}
            onChange={(event) => patch({ kcFocus: event.target.value })}
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className={labelClass}>Explanation</span>
        <textarea
          rows={3}
          className={fieldClass}
          value={objective.explanation}
          onChange={(event) => patch({ explanation: event.target.value })}
        />
      </label>

      {needsWorkedExample ? (
        <WorkedExampleEditor objective={objective} onChange={onChange} />
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className={labelClass}>Practice question</span>
          <textarea
            rows={2}
            className={fieldClass}
            value={objective.practice.question}
            onChange={(event) =>
              patch({ practice: { ...objective.practice, question: event.target.value } })
            }
          />
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Practice answer</span>
          <textarea
            rows={2}
            className={fieldClass}
            value={objective.practice.answer}
            onChange={(event) =>
              patch({ practice: { ...objective.practice, answer: event.target.value } })
            }
          />
        </label>
      </div>
    </div>
  );
}

function WorkedExampleEditor({
  objective,
  onChange,
}: {
  objective: ObjectiveDraft;
  onChange: (next: ObjectiveDraft) => void;
}) {
  const { workedExample } = objective;
  const patchWorked = (next: Partial<ObjectiveDraft["workedExample"]>) =>
    onChange({ ...objective, workedExample: { ...workedExample, ...next } });
  const setStep = (index: number, key: "label" | "content", value: string) =>
    patchWorked({
      steps: workedExample.steps.map((step, i) =>
        i === index ? { ...step, [key]: value } : step
      ),
    });

  return (
    <section className="space-y-3 border-t border-(--line) pt-3">
      <p className={labelClass}>Worked example</p>
      <textarea
        rows={2}
        className={fieldClass}
        placeholder="Problem statement"
        value={workedExample.problem}
        onChange={(event) => patchWorked({ problem: event.target.value })}
      />
      {workedExample.steps.map((step, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            className={`${fieldClass} max-w-[120px]`}
            value={step.label}
            onChange={(event) => setStep(index, "label", event.target.value)}
            placeholder="Step 1"
          />
          <input
            className={fieldClass}
            value={step.content}
            onChange={(event) => setStep(index, "content", event.target.value)}
            placeholder="What happens in this step"
          />
          <button
            type="button"
            onClick={() =>
              patchWorked({ steps: workedExample.steps.filter((_, i) => i !== index) })
            }
            className="shrink-0 text-xs text-(--muted) hover:text-(--danger)"
          >
            remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          patchWorked({
            steps: [
              ...workedExample.steps,
              { label: `Step ${workedExample.steps.length + 1}`, content: "" },
            ],
          })
        }
        className="text-xs font-semibold text-(--accent-deep) hover:underline"
      >
        add step
      </button>
      <input
        className={fieldClass}
        placeholder="Final answer"
        value={workedExample.finalAnswer}
        onChange={(event) => patchWorked({ finalAnswer: event.target.value })}
      />
    </section>
  );
}
