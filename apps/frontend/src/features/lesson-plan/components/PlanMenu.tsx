import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

export type PlanMenuItem = { label: string; onSelect: () => void };

/** The "···" button beside a plan's title: the things that change the plan itself. */
export function PlanMenu({ items }: { items: PlanMenuItem[] }) {
  if (items.length === 0) {
    return null;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label="More"
            className="text-muted-foreground hover:text-foreground"
            size="icon-sm"
            variant="outline"
          />
        }
      >
        ···
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items.map((item) => (
          <DropdownMenuItem key={item.label} className="px-3 py-2" onClick={item.onSelect}>
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
