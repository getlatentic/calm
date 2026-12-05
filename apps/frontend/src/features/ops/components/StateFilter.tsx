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
  states: readonly string[];
  value: string;
  onChange: (state: string) => void;
}) {
  const choose = (next: string[]) => onChange(next[0] ?? "all");
  return (
    <ToggleGroup
      {...GROUP_LOOK}
      aria-label={label}
      value={[value]}
      onValueChange={choose}
      className="flex-wrap"
    >
      {states.map((state) => (
        <ToggleGroupItem key={state} value={state} className="capitalize">
          {state}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
