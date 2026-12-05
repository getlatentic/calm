import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { lessonCountText, type WeekRow } from "../lib/weeks";
import { Chevron } from "./Chevron";

function WaitingDot({ count }: { count: number }) {
  return (
    <span
      aria-label={`${count} waiting`}
      className="size-2 self-center rounded-full bg-primary"
      role="img"
      title={`${count} waiting`}
    />
  );
}

function WeekButton({ week, open, onToggle }: { onToggle: () => void; open: boolean; week: WeekRow; }) {
  const hasWaiting = week.waiting > 0;
  return (
    <Button
      aria-expanded={open}
      className="h-auto w-full justify-start gap-4 rounded-none px-4 py-3 text-left font-normal whitespace-normal aria-expanded:bg-transparent"
      variant="ghost"
      onClick={onToggle}
    >
      <span className="w-12 text-sm text-muted-foreground">Wk {week.number}</span>
      <span className="flex flex-1 flex-wrap items-baseline gap-x-3 text-sm font-semibold text-foreground">
        {week.title}
        {hasWaiting && <WaitingDot count={week.waiting} />}
        {week.current && <span className="text-xs font-normal text-primary">This week</span>}
      </span>
      {week.startsOn && <span className="text-xs text-muted-foreground">{week.startsOn}</span>}
      <span className="text-xs text-muted-foreground">{lessonCountText(week.lessons.length)}</span>
      <Chevron open={open} />
    </Button>
  );
}

function LessonLink({ lesson }: { lesson: WeekRow["lessons"][number] }) {
  return (
    <li className="border-t border-border">
      <Link
        className="flex items-center gap-4 py-2.5 pl-20 pr-4 hover:bg-border/40"
        href={`/app/lessons/${lesson.id}`}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm text-foreground">{lesson.title}</span>
          {lesson.waiting && (
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-primary" />
              {lesson.waiting}
            </span>
          )}
        </span>
        <Chevron open={false} />
      </Link>
    </li>
  );
}

/** One week: its number, topic and lesson count, opening to its lessons. */
function Week({ week, open, onToggle }: { onToggle: () => void; open: boolean; week: WeekRow; }) {
  return (
    <li className="border-t border-border first:border-t-0" id={`week-${week.id}`}>
      <WeekButton open={open} week={week} onToggle={onToggle} />
      {open && (
        <ul className="bg-muted">
          {week.lessons.map((lesson) => (
            <LessonLink key={lesson.id} lesson={lesson} />
          ))}
        </ul>
      )}
    </li>
  );
}

function WeekTable({ children }: { children: ReactNode }) {
  return <div className="border border-border bg-card">{children}</div>;
}

function WeekTableHeader() {
  return (
    <div className="flex gap-4 bg-muted px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">
      <span className="w-12">Week</span>
      <span>Topic</span>
    </div>
  );
}

/** The term's weeks under a Week / Topic header, each opening to its lessons. */
export function WeekList({
  weeks,
  isOpen,
  onToggle,
}: {
  isOpen: (week: WeekRow) => boolean;
  onToggle: (week: WeekRow) => void;
  weeks: WeekRow[];
}) {
  return (
    <WeekTable>
      <WeekTableHeader />
      <ul>
        {weeks.map((week) => (
          <Week key={week.id} open={isOpen(week)} week={week} onToggle={() => onToggle(week)} />
        ))}
      </ul>
    </WeekTable>
  );
}
