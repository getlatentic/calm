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
  option: OptionDraft;
  onChange: ItemChange;
}) {
  const removable = canRemoveOption(item);
  const asksWhy = asksMisconception(item, option);
  const misconception = item.distractorMisconceptions[option.key] ?? "";
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <Label className="gap-1 font-normal text-muted-foreground">
          <RadioGroupItem value={option.key} aria-label={`Mark option ${option.key} correct`} />
          <span className="w-4 font-semibold">{option.key}</span>
        </Label>
        <Input
          value={option.text}
          placeholder={`Option ${option.key}`}
          onChange={(event) => onChange(withOptionText(item, option.key, event.target.value))}
        />
        {removable && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onChange(withOptionRemoved(item, option.key))}
            className="text-xs text-muted-foreground hover:text-destructive"
            aria-label={`Remove option ${option.key}`}
          >
            ✕
          </Button>
        )}
      </div>
      {asksWhy && (
        <Input
          className="ml-7 h-7 w-[calc(100%-1.75rem)] bg-(--surface-2) px-2 py-1 text-xs text-muted-foreground md:text-xs"
          value={misconception}
          placeholder="misconception if chosen (e.g. divides_instead_of_multiplies)"
          onChange={(event) => onChange(withMisconception(item, option.key, event.target.value))}
          aria-label={`Misconception for option ${option.key}`}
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
          variant="link"
          size="sm"
          onClick={() => onChange(withOptionAdded(item))}
          className="h-auto px-0 font-semibold text-primary"
        >
          + add option
        </Button>
      )}
    </fieldset>
  );
}
