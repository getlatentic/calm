import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import type { ClassworkItemDraft, OptionDraft } from "../manualClassworkDraft";

import {
  asksMisconception,
  canAddOption,
  canRemoveOption,
  withMisconception,
  withOptionAdded,
  withOptionRemoved,
  withOptionText,
} from "../manualClassworkEdits";
import { labelClass } from "./classworkLabel";

type ItemChange = (next: ClassworkItemDraft) => void;

function OptionRow({
  item,
  option,
  onChange,
}: {
  item: ClassworkItemDraft;
  onChange: ItemChange;
  option: OptionDraft;
}) {
  const removable = canRemoveOption(item);
  const asksWhy = asksMisconception(item, option);
  const misconception = item.distractorMisconceptions[option.key] ?? "";
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <Label className="gap-1 font-normal text-muted-foreground">
          <RadioGroupItem aria-label={`Mark option ${option.key} correct`} value={option.key} />
          <span className="w-4 font-semibold">{option.key}</span>
        </Label>
        <Input
          placeholder={`Option ${option.key}`}
          value={option.text}
          onChange={(event) => onChange(withOptionText(item, option.key, event.target.value))}
        />
        {removable && (
          <Button
            aria-label={`Remove option ${option.key}`}
            className="text-xs text-muted-foreground hover:text-destructive"
            size="icon-sm"
            variant="ghost"
            onClick={() => onChange(withOptionRemoved(item, option.key))}
          >
            ✕
          </Button>
        )}
      </div>
      {asksWhy && (
        <Input
          aria-label={`Misconception for option ${option.key}`}
          className="ml-7 h-7 w-[calc(100%-1.75rem)] bg-(--surface-2) px-2 py-1 text-xs text-muted-foreground md:text-xs"
          placeholder="misconception if chosen (e.g. divides_instead_of_multiplies)"
          value={misconception}
          onChange={(event) => onChange(withMisconception(item, option.key, event.target.value))}
        />
      )}
    </div>
  );
}

/** The options of one item: type each, mark the correct one, tag each wrong one with a misconception. */
export function ClassworkOptionsFieldset({
  item,
  onChange,
}: {
  item: ClassworkItemDraft;
  onChange: ItemChange;
}) {
  const chosen = item.correctOption || null;
  const canAdd = canAddOption(item);
  return (
    <fieldset className="space-y-2">
      <legend className={labelClass}>Options — select the correct one</legend>
      <RadioGroup
        aria-label="Correct option"
        value={chosen}
        onValueChange={(value) => onChange({ ...item, correctOption: value as string })}
      >
        {item.options.map((option) => (
          <OptionRow key={option.key} item={item} option={option} onChange={onChange} />
        ))}
      </RadioGroup>
      {canAdd && (
        <Button
          className="h-auto px-0 font-semibold text-primary"
          size="sm"
          variant="link"
          onClick={() => onChange(withOptionAdded(item))}
        >
          + add option
        </Button>
      )}
    </fieldset>
  );
}
