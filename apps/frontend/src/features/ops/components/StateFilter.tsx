import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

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
  return (
    <ToggleGroup
      aria-label={label}
      variant="outline"
      size="sm"
      spacing={1}
      value={[value]}
      onValueChange={(next) => onChange(next[0] ?? "all")}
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
