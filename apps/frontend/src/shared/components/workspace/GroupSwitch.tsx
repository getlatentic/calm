import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import type { NavSwitch } from "./SidebarNav";

/** The chosen listing stands out as a raised white tab; the other recedes. */
const ITEM =
  "flex-1 text-muted-foreground data-pressed:bg-background data-pressed:font-medium data-pressed:text-foreground data-pressed:shadow-sm";

const GROUP = { variant: "outline", size: "sm", spacing: 0 } as const;

/** Two or three ways to list what is under it, one chosen; it takes the place of the group's heading. */
export function GroupSwitch({ switcher }: { switcher: NavSwitch }) {
  const { label, options, value, onChange } = switcher;
  const pick = (next: string[]) => {
    const first = next.at(0);
    if (first !== undefined) {
      onChange(first);
    }
  };
  return (
    <ToggleGroup
      {...GROUP}
      aria-label={label}
      className="mx-2 mb-1 w-[calc(100%-1rem)]"
      value={[value]}
      onValueChange={pick}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} className={ITEM} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
