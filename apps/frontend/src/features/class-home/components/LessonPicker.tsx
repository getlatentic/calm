import { ChevronDownIcon } from "lucide-react";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import { useWeekChoice } from "../hooks/useWeekChoice";
import { isTeachingWeek, weekLabel } from "../lib/focusWeek";

type WeekPickerProps = {
  shownWeek: WeekRow;
  teachingWeek: null | WeekRow;
  weeks: WeekRow[];
};

function WeekOption({ week, teaching }: { teaching: boolean; week: WeekRow }) {
  return (
    <DropdownMenuRadioItem value={String(week.number)}>
      <span className="truncate">{weekLabel(week)}</span>
      {teaching && <span className="ml-auto pl-3 text-xs text-muted-foreground">This week</span>}
    </DropdownMenuRadioItem>
  );
}

/** The week the ask box and the ideas are about, and the term's other weeks to switch to. */
export function WeekPicker({ shownWeek, teachingWeek, weeks }: WeekPickerProps) {
  const choose = useWeekChoice(weeks, teachingWeek);
  const trigger = (
    <Button aria-label={`Week shown: ${weekLabel(shownWeek)}. Change week`} size="xs" variant="secondary" />
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid="home-week" render={trigger}>
        Week {shownWeek.number} · {shownWeek.title}
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-64">
        <DropdownMenuRadioGroup value={String(shownWeek.number)} onValueChange={choose}>
          {weeks.map((week) => (
            <WeekOption key={week.id} teaching={isTeachingWeek(week, teachingWeek)} week={week} />
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
