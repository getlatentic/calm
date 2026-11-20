import { useId } from "react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { Textarea } from "@/shared/components/ui/textarea";

import type {
  CurriculumObjectiveOption,
  KcType,
  ObjectiveDraft,
} from "../manualDraft";

/** Stands for "not mapped yet" in the select, whose values cannot be empty. */
const UNMAPPED = "none";
const labelClass =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const KC_TYPES: { value: KcType; label: string }[] = [
  { value: "concept", label: "Concept (definition / idea)" },
  { value: "procedure", label: "Procedure (step-by-step method)" },
  {
    value: "representation",
    label: "Representation (diagram / number line / table)",
  },
];

/**
 * Edit one lesson objective and its instructional content. A concept objective
 * needs only an explanation; a procedure/representation objective also captures a
 * worked example. A practice item is always captured (it drives the evaluation
 * step). Content fields take Markdown + LaTeX via the MathLive-backed editor.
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
  const patch = (next: Partial<ObjectiveDraft>) =>
    onChange({ ...objective, ...next });
  const needsWorkedExample = objective.kcType !== "concept";
  const id = useId();

  return (
    <div className="space-y-4 border border-input bg-card p-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <p className="text-sm font-semibold text-foreground">
          Objective {index + 1}
        </p>
        <Button
          variant="link"
          size="sm"
          onClick={onRemove}
          className="h-auto px-0 font-normal text-muted-foreground hover:text-destructive hover:no-underline"
        >
          Remove
        </Button>
      </div>

      <div className="block space-y-1">
        <label htmlFor={`${id}-curriculum`} className={labelClass}>
          Curriculum objective it serves
        </label>
        <OptionSelect
          id={`${id}-curriculum`}
          value={objective.curriculumObjectiveId || UNMAPPED}
          onValueChange={(value) =>
            patch({ curriculumObjectiveId: value === UNMAPPED ? "" : value })
          }
          options={[
            { value: UNMAPPED, label: "— map to a curriculum objective —" },
            ...curriculumOptions.map((option) => ({
              value: option.curriculum_objective_id,
              label: `${option.objective_order}. ${option.objective_text}`,
            })),
          ]}
        />
      </div>

      <label className="block space-y-1">
        <span className={labelClass}>
          Objective — what the learner will be able to do
        </span>
        <Textarea
          rows={2}
          value={objective.objectiveText}
          onChange={(event) => patch({ objectiveText: event.target.value })}
        />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="block space-y-1">
          <label htmlFor={`${id}-type`} className={labelClass}>
            Type
          </label>
          <OptionSelect
            id={`${id}-type`}
            value={objective.kcType}
            onValueChange={(value) => patch({ kcType: value as KcType })}
            options={KC_TYPES}
          />
        </div>
        <label className="block space-y-1">
          <span className={labelClass}>Focus — the specific skill or idea</span>
          <Input
            value={objective.kcFocus}
            onChange={(event) => patch({ kcFocus: event.target.value })}
          />
        </label>
      </div>

      <div className="space-y-1">
        <span className={labelClass}>Explanation</span>
        <RichContentEditor
          value={objective.explanation}
          onChange={(text) => patch({ explanation: text })}
          rows={3}
          placeholder="Explain the idea. Use $…$ for maths, e.g. $3 \times 10 = 30$."
        />
      </div>

      {needsWorkedExample ? (
        <WorkedExampleEditor objective={objective} onChange={onChange} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <span className={labelClass}>Practice question</span>
          <RichContentEditor
            value={objective.practice.question}
            onChange={(text) =>
              patch({ practice: { ...objective.practice, question: text } })
            }
            rows={2}
          />
        </div>
        <div className="space-y-1">
          <span className={labelClass}>Practice answer</span>
          <RichContentEditor
            value={objective.practice.answer}
            onChange={(text) =>
              patch({ practice: { ...objective.practice, answer: text } })
            }
            rows={2}
          />
        </div>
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
  const labelClassLocal =
    "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
  const patchWorked = (next: Partial<ObjectiveDraft["workedExample"]>) =>
    onChange({ ...objective, workedExample: { ...workedExample, ...next } });
  const setStep = (
    stepIndex: number,
    key: "label" | "content",
    value: string,
  ) =>
    patchWorked({
      steps: workedExample.steps.map((step, i) =>
        i === stepIndex ? { ...step, [key]: value } : step,
      ),
    });

  return (
    <section className="space-y-3 border-t border-border pt-3">
      <p className={labelClassLocal}>Worked example</p>
      <RichContentEditor
        value={workedExample.problem}
        onChange={(text) => patchWorked({ problem: text })}
        rows={2}
        placeholder="Problem statement"
      />
      {workedExample.steps.map((step, stepIndex) => (
        <div
          key={stepIndex}
          className="space-y-1 border-l-2 border-border pl-3"
        >
          <div className="flex items-center justify-between">
            <Input
              className="h-7 max-w-[140px] px-2 py-1 text-xs md:text-xs"
              value={step.label}
              onChange={(event) =>
                setStep(stepIndex, "label", event.target.value)
              }
              placeholder="Step 1"
            />
            <Button
              variant="link"
              size="sm"
              onClick={() =>
                patchWorked({
                  steps: workedExample.steps.filter((_, i) => i !== stepIndex),
                })
              }
              className="h-auto px-0 font-normal text-muted-foreground hover:text-destructive hover:no-underline"
            >
              remove step
            </Button>
          </div>
          <RichContentEditor
            value={step.content}
            onChange={(text) => setStep(stepIndex, "content", text)}
            rows={2}
            placeholder="What happens in this step"
          />
        </div>
      ))}
      <Button
        variant="link"
        size="sm"
        onClick={() =>
          patchWorked({
            steps: [
              ...workedExample.steps,
              { label: `Step ${workedExample.steps.length + 1}`, content: "" },
            ],
          })
        }
        className="h-auto px-0 font-semibold text-primary"
      >
        + add step
      </Button>
      <div className="space-y-1">
        <span className={labelClassLocal}>Final answer</span>
        <RichContentEditor
          value={workedExample.finalAnswer}
          onChange={(text) => patchWorked({ finalAnswer: text })}
          rows={1}
          placeholder="Final answer"
        />
      </div>
    </section>
  );
}
