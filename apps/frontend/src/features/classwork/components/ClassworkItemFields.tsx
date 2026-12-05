import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { Textarea } from "@/shared/components/ui/textarea";

import type {
  KnowledgeComponentOption,
  ManualClassworkObjective,
} from "../api/manualClasswork";

import { DIFFICULTIES, knowledgeComponentOptions, objectiveOptions, selectValue, toDraft } from "../classworkChoices";
import { labelClass } from "./classworkLabel";

type FieldProps<Value> = { id: string; onChange: (next: Value) => void; value: Value; };

export function ObjectiveField({
  id,
  value,
  onChange,
  objectives,
}: FieldProps<string> & { objectives: ManualClassworkObjective[] }) {
  const options = objectiveOptions(objectives);
  return (
    <div className="space-y-1">
      <Label className={labelClass} htmlFor={id}>
        Objective this item assesses
      </Label>
      <OptionSelect
        id={id}
        options={options}
        value={selectValue(value)}
        onValueChange={(next) => onChange(toDraft(next))}
      />
    </div>
  );
}

export function QuestionField({ id, value, onChange }: FieldProps<string>) {
  return (
    <div className="space-y-1">
      <Label className={labelClass} htmlFor={id}>
        Question
      </Label>
      <Textarea
        id={id}
        placeholder="The classwork question as written"
        rows={2}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function KnowledgeComponentField({
  id,
  value,
  onChange,
  knowledgeComponents,
}: FieldProps<string> & { knowledgeComponents: KnowledgeComponentOption[] }) {
  const options = knowledgeComponentOptions(knowledgeComponents);
  return (
    <div className="space-y-1">
      <Label className={labelClass} htmlFor={id}>
        Knowledge component (optional)
      </Label>
      <OptionSelect
        id={id}
        options={options}
        value={selectValue(value)}
        onValueChange={(next) => onChange(toDraft(next))}
      />
    </div>
  );
}

export function DifficultyField({ id, value, onChange }: FieldProps<string>) {
  return (
    <div className="space-y-1">
      <Label className={labelClass} htmlFor={id}>
        Difficulty (optional)
      </Label>
      <OptionSelect
        id={id}
        options={DIFFICULTIES}
        value={selectValue(value)}
        onValueChange={(next) => onChange(toDraft(next))}
      />
    </div>
  );
}
