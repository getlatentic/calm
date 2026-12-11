import { ChevronDownIcon } from "lucide-react";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import { useLessonChoice } from "../hooks/useLessonChoice";
import { isTeachingWeek, type ShownLesson, weekLabel, weeksWithLessons } from "../lib/focusWeek";

type LessonPickerProps = {
  shownLesson: ShownLesson;
  teachingWeek: null | WeekRow;
  weeks: WeekRow[];
};

function WeekLessons({ week, teachingWeek }: { teachingWeek: null | WeekRow; week: WeekRow }) {
  const teaching = isTeachingWeek(week, teachingWeek);
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel className="flex text-xs text-muted-foreground">
        <span className="truncate">{weekLabel(week)}</span>
        {teaching && <span className="ml-auto pl-3">This week</span>}
      </DropdownMenuLabel>
      {week.lessons.map((lesson) => (
        <DropdownMenuRadioItem key={lesson.id} value={lesson.id}>
          <span className="truncate">{lesson.title}</span>
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuGroup>
  );
}

/** The lesson the ask box is about, chosen from the term's lessons grouped by week. */
export function LessonPicker({ shownLesson, teachingWeek, weeks }: LessonPickerProps) {
  const choose = useLessonChoice(weeks, teachingWeek);
  const label = `Week ${shownLesson.weekNumber} · ${shownLesson.title}`;
  const listed = weeksWithLessons(weeks);
  const trigger = (
    <Button
      aria-label={`Lesson: ${label}. Change lesson`}
      className="bg-accent text-accent-foreground hover:bg-accent/70"
      size="xs"
      variant="secondary"
    />
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid="home-lesson" render={trigger}>
        {label}
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-64">
        <DropdownMenuRadioGroup value={shownLesson.id} onValueChange={choose}>
          {listed.map((week) => (
            <WeekLessons key={week.id} teachingWeek={teachingWeek} week={week} />
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
