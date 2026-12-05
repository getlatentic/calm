import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

const GROUP_LOOK = { variant: "outline", size: "sm", spacing: 1 } as const;

/** The states a table can be narrowed to, "all" first. */
export function StateFilter({
  label,
  states,
  value,
  onChange,
}: {
  label: string;
  onChange: (state: string) => void;
  states: readonly string[];
  value: string;
}) {
  const choose = (next: string[]) => onChange(next[0] ?? "all");
  return (
    <ToggleGroup
      {...GROUP_LOOK}
      aria-label={label}
      className="flex-wrap"
      value={[value]}
      onValueChange={choose}
    >
      {states.map((state) => (
        <ToggleGroupItem key={state} className="capitalize" value={state}>
          {state}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
