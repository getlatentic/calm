import { CheckIcon, PencilIcon, TrashIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { nonEmpty } from "@/shared/lib/nonEmpty";
import { cn } from "@/shared/lib/utils";

import type { LessonPeriod } from "../hooks/useSchemeOfWork";

import { lessonPeriodSubtitle } from "../lib/lessonPeriodLabels";
import { type RowState } from "../lib/syllabusView";

function markerColours(state: RowState): string {
  if (state.planned) return "bg-green-100 text-green-600";
  return state.open ? "bg-primary" : "bg-muted/30";
}

function RowMarker({ state }: { state: RowState }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-1 flex size-4 items-center justify-center transition-colors",
        markerColours(state)
      )}
    >
      {state.planned && <CheckIcon className="size-2.5" />}
    </span>
  );
}

function RowActions({ onEdit, onDelete }: { onDelete?: () => void; onEdit?: () => void; }) {
  return (
    <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md border bg-card p-0.5 opacity-0 backdrop-blur transition-opacity group-focus-within/item:opacity-100 group-hover/item:opacity-100">
      {onEdit && (
        <Button
          aria-label="Edit session"
          className="size-auto rounded p-1.5 text-muted-foreground hover:text-foreground"
          size="icon-sm"
          variant="ghost"
          onClick={onEdit}
        >
          <PencilIcon className="size-3" />
        </Button>
      )}
      {onDelete && (
        <Button
          aria-label="Delete session"
          className="size-auto rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
          size="icon-sm"
          variant="ghost"
          onClick={onDelete}
        >
          <TrashIcon className="size-3" />
        </Button>
      )}
    </span>
  );
}

/** One lesson of a week: a button that opens it, and in editing mode its edit and delete buttons. */
export function SessionRow({
  day,
  state,
  onOpen,
  onEdit,
  onDelete,
}: {
  day: LessonPeriod;
  onDelete?: () => void;
  /** Present while editing. */
  onEdit?: () => void;
  onOpen: () => void;
  state: RowState;
}) {
  const subtitle = lessonPeriodSubtitle(day);
  const title = nonEmpty(day.title) ?? day.subtopic_title;
  const hasActions = onEdit !== undefined || onDelete !== undefined;
  const buttonClass = cn(
    "flex w-full cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition-all duration-200 group-hover/item:pr-14",
    state.open
      ? "border-accent bg-accent/80"
      : "border-transparent bg-transparent hover:border-border/50 hover:bg-muted/20"
  );
  const titleClass = cn("block truncate text-sm font-medium", state.open ? "text-primary" : "text-foreground");
  return (
    <li className="group/item relative" data-testid="session-item">
      <button
        className={buttonClass}
        type="button"
        onClick={onOpen}
      >
        <RowMarker state={state} />
        <span className="min-w-0 flex-1">
          <span className={titleClass}>{title}</span>
          {subtitle && <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">{subtitle}</span>}
        </span>
      </button>
      {hasActions && <RowActions onDelete={onDelete} onEdit={onEdit} />}
    </li>
  );
}
