import { useId } from "react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { Textarea } from "@/shared/components/ui/textarea";

import type {
  KnowledgeComponentOption,
  ManualClassworkObjective,
} from "../api/manualClasswork";
import {
  nextOptionKey,
  type ClassworkItemDraft,
  type OptionDraft,
} from "../manualClassworkDraft";

// A Select item cannot carry an empty value, so "not chosen" uses this one.
const NONE = "none";
const toDraft = (value: string) => (value === NONE ? "" : value);

const labelClass = "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const DIFFICULTIES = [
  { value: NONE, label: "—" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

/**
 * Enter one MCQ classwork item: tag it to a lesson objective, write the stem and
 * options, and mark the correct one. The optional knowledge component and difficulty
 * mirror what the generated diagnostic stores. (Per-distractor misconceptions are
 * derived later, in FD-03 — not entered here.)
 */
export function ManualClassworkItemCard({
  item,
  index,
  objectives,
  knowledgeComponents,
  onChange,
  onRemove,
}: {
  item: ClassworkItemDraft;
  index: number;
  objectives: ManualClassworkObjective[];
  knowledgeComponents: KnowledgeComponentOption[];
  onChange: (next: ClassworkItemDraft) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const patch = (next: Partial<ClassworkItemDraft>) => onChange({ ...item, ...next });

  const setOption = (key: string, text: string) =>
    patch({
      options: item.options.map((option) => (option.key === key ? { ...option, text } : option)),
    });

  const setMisconception = (key: string, value: string) =>
    patch({
      distractorMisconceptions: { ...item.distractorMisconceptions, [key]: value },
    });

  const addOption = () => {
    const key = nextOptionKey(item.options);
    if (!key) return;
    patch({ options: [...item.options, { key, text: "" }] });
  };

  const removeOption = (key: string) =>
    patch({
      options: item.options.filter((option) => option.key !== key),
      correctOption: item.correctOption === key ? "" : item.correctOption,
    });

  return (
    <div className="space-y-4 border border-input bg-card p-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <p className="text-sm font-semibold text-foreground">Item {index + 1}</p>
        <Button
          variant="link"
          size="sm"
          onClick={onRemove}
          className="h-auto px-0 font-normal text-muted-foreground hover:text-destructive hover:no-underline"
        >
          Remove
        </Button>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${id}-objective`} className={labelClass}>
          Objective this item assesses
        </Label>
        <OptionSelect
          id={`${id}-objective`}
          options={[
            { value: NONE, label: "— tag to a lesson objective —" },
            ...objectives.map((objective) => ({
              value: objective.lesson_objective_id,
              label: objective.objective_text || objective.lesson_objective_id,
            })),
          ]}
          value={item.lessonObjectiveId || NONE}
          onValueChange={(value) => patch({ lessonObjectiveId: toDraft(value) })}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${id}-stem`} className={labelClass}>
          Question
        </Label>
        <Textarea
          id={`${id}-stem`}
          rows={2}
          value={item.stem}
          placeholder="The classwork question as written"
          onChange={(event) => patch({ stem: event.target.value })}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className={labelClass}>Options — select the correct one</legend>
        <RadioGroup
          aria-label="Correct option"
          value={item.correctOption || null}
          onValueChange={(value) => patch({ correctOption: value as string })}
        >
          {item.options.map((option: OptionDraft) => (
            <div key={option.key} className="space-y-1">
              <div className="flex items-center gap-2">
                <Label className="gap-1 font-normal text-muted-foreground">
                  <RadioGroupItem
                    value={option.key}
                    aria-label={`Mark option ${option.key} correct`}
                  />
                  <span className="w-4 font-semibold">{option.key}</span>
                </Label>
                <Input
                  value={option.text}
                  placeholder={`Option ${option.key}`}
                  onChange={(event) => setOption(option.key, event.target.value)}
                />
                {item.options.length > 2 ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeOption(option.key)}
                    className="text-xs text-muted-foreground hover:text-destructive"
                    aria-label={`Remove option ${option.key}`}
                  >
                    ✕
                  </Button>
                ) : null}
              </div>
              {option.key !== item.correctOption && option.text.trim() ? (
                <Input
                  className="ml-7 h-7 w-[calc(100%-1.75rem)] bg-(--surface-2) px-2 py-1 text-xs text-muted-foreground md:text-xs"
                  value={item.distractorMisconceptions[option.key] ?? ""}
                  placeholder="misconception if chosen (e.g. divides_instead_of_multiplies)"
                  onChange={(event) => setMisconception(option.key, event.target.value)}
                  aria-label={`Misconception for option ${option.key}`}
                />
              ) : null}
            </div>
          ))}
        </RadioGroup>
        {item.options.length < 8 ? (
          <Button
            variant="link"
            size="sm"
            onClick={addOption}
            className="h-auto px-0 font-semibold text-primary"
          >
            + add option
          </Button>
        ) : null}
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-kc`} className={labelClass}>
            Knowledge component (optional)
          </Label>
          <OptionSelect
            id={`${id}-kc`}
            options={[
              { value: NONE, label: "— none —" },
              ...knowledgeComponents.map((kc) => ({
                value: kc.id,
                label: `${kc.kc_code} — ${kc.description}`,
              })),
            ]}
            value={item.knowledgeComponentId || NONE}
            onValueChange={(value) => patch({ knowledgeComponentId: toDraft(value) })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-difficulty`} className={labelClass}>
            Difficulty (optional)
          </Label>
          <OptionSelect
            id={`${id}-difficulty`}
            options={DIFFICULTIES}
            value={item.difficulty || NONE}
            onValueChange={(value) => patch({ difficulty: toDraft(value) })}
          />
        </div>
      </div>
    </div>
  );
}
