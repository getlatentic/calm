import type { ReactNode } from "react";

import { ChevronDownIcon, PencilIcon, PlusIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import type { SchemeOfWork } from "../hooks/useSchemeOfWork";

import { lessonPeriodName } from "../lib/lessonPeriodLabels";

type WeekHeaderProps = {
  isOpen: boolean;
  onEdit?: () => void;
  onToggle: () => void;
  week: SchemeOfWork;
};

const EDIT_WEEK_BUTTON = {
  variant: "ghost",
  size: "icon-sm",
  "data-testid": "week-edit-btn",
  className:
    "relative z-10 size-auto rounded p-1 opacity-0 transition-opacity focus-visible:opacity-100 group-hover/header:opacity-100",
} as const;

function EditWeekButton({ weekNumber, onEdit }: { onEdit: () => void; weekNumber: number; }) {
  return (
    <Button {...EDIT_WEEK_BUTTON} aria-label={`Edit week ${weekNumber}`} onClick={onEdit}>
      <PencilIcon className="size-4 text-muted-foreground" />
    </Button>
  );
}

function WeekHeading({ week, isOpen, onToggle, onEdit }: WeekHeaderProps) {
  const lessons = week.lesson_periods.map((day) => lessonPeriodName(day));
  const isCollapsed = !isOpen;
  const unitsSummary = `${lessons.length} units: ${lessons.join(", ")}`;
  const titleClass = cn("truncate text-sm font-medium", isOpen ? "text-foreground" : "text-muted-foreground");
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2">
        <h4 className={titleClass}>
          <button
            aria-expanded={isOpen}
            className="block max-w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:content-['']"
            type="button"
            onClick={onToggle}
          >
            {week.title}
          </button>
        </h4>
        {onEdit && <EditWeekButton weekNumber={week.week_number} onEdit={onEdit} />}
      </div>
      {isCollapsed && <p className="max-w-[200px] truncate text-[10px] text-muted-foreground/70">{unitsSummary}</p>}
    </div>
  );
}

function WeekHeader({ week, isOpen, onToggle, onEdit }: WeekHeaderProps) {
  const numberClass = cn(
    "flex size-10 shrink-0 items-center justify-center rounded-lg border text-sm font-bold transition-colors",
    isOpen
      ? "border-primary bg-primary text-white"
      : "border-border bg-white text-muted-foreground group-hover/header:border-primary/50 group-hover/header:text-primary"
  );
  return (
    <header className="group/header relative flex items-center justify-between p-4">
      <div className="flex flex-1 items-center gap-4">
        <span className={numberClass}>
          W{week.week_number}
        </span>
        <WeekHeading isOpen={isOpen} week={week} onEdit={onEdit} onToggle={onToggle} />
      </div>
      <ChevronDownIcon
        aria-hidden
        className={cn("ml-2 size-4 text-muted-foreground transition-transform duration-300", isOpen && "rotate-180")}
      />
    </header>
  );
}

/** One week of the syllabus: its header, and its lessons while it is open. */
export function WeekCard({
  week,
  isOpen,
  isHighlighted,
  onToggle,
  onEdit,
  children,
}: {
  children: ReactNode;
  /** The week holds the selected lesson. */
  isHighlighted: boolean;
  isOpen: boolean;
  /** Present while editing. */
  onEdit?: () => void;
  onToggle: () => void;
  week: SchemeOfWork;
}) {
  const showLessons = isOpen || isHighlighted;
  const cardClass = cn(
    "overflow-hidden rounded-xl border transition-all duration-300",
    showLessons
      ? "border-primary/20 bg-white ring-1 ring-primary/5"
      : "border-transparent bg-card hover:border-border hover:bg-card"
  );
  return (
    <section className={cardClass}>
      <WeekHeader isOpen={isOpen} week={week} onEdit={onEdit} onToggle={onToggle} />
      {showLessons && (
        <div className="animate-in slide-in-from-top-1 space-y-1 px-4 pb-4 duration-200">
          <hr className="mb-3 h-px w-full border-0 bg-linear-to-r from-transparent via-border to-transparent opacity-50" />
          {children}
        </div>
      )}
    </section>
  );
}

/** The button at the end of an open week that adds a lesson to it. */
export function AddSessionButton({ weekNumber, onAdd }: { onAdd: () => void; weekNumber: number; }) {
  return (
    <Button
      className="group/add mt-2 h-auto w-full gap-2 rounded-lg border border-dashed border-input p-2 text-xs font-medium text-muted-foreground transition-colors hover:border-border hover:bg-muted/30 hover:text-foreground"
      variant="ghost"
      onClick={onAdd}
    >
      <PlusIcon className="size-3 group-hover/add:text-primary" />
      Add Session to Week {weekNumber}
    </Button>
  );
}
