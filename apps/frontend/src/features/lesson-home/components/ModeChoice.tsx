import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

type Option<Value extends string> = { hint: string; label: string; value: Value; };

const CHOICE_BASE =
  "h-auto flex-col items-start gap-0.5 rounded-none border px-3 py-2 text-left font-normal whitespace-normal aria-pressed:bg-card ";
const CHOICE_ON = "border-foreground bg-card";
const CHOICE_OFF = "border-input text-muted-foreground hover:border-muted-foreground";

/** A choice between a few ways of doing a thing, each with a one-line hint. */
export function ModeChoice<Value extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  onPick: (picked: Value) => void;
  options: readonly Option<Value>[];
  value: Value;
}) {
  const pick = (next: string[]) => {
    const picked = next[0] as undefined | Value;
    if (picked) onPick(picked);
  };
  const choices = options.map((option) => ({
    option,
    className: `${CHOICE_BASE}${option.value === value ? CHOICE_ON : CHOICE_OFF}`,
  }));
  return (
    <ToggleGroup
      aria-label={label}
      className="grid w-full gap-2 sm:grid-cols-2"
      value={[value]}
      onValueChange={pick}
    >
      {choices.map(({ option, className }) => (
        <ToggleGroupItem key={option.value} className={className} value={option.value}>
          <span className="text-sm font-semibold text-foreground">{option.label}</span>
          <span className="text-xs text-muted-foreground">{option.hint}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
