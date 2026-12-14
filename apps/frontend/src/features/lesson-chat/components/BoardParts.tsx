import type { ReactNode } from "react";

import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";

import { PaneBar } from "@/features/agent-chat/components/ChatLayoutParts";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";
import { cn } from "@/shared/lib/utils";

import { useSideScroll } from "../hooks/useSideScroll";
import { boardMinWidth, type CellView, type PlanStatus, type StepColumn } from "../lib/boardView";

const AMBER = "border-amber-300 bg-amber-50";

const PILL_TONE: Record<PlanStatus["tone"], string> = {
  amber: "bg-amber-100 text-amber-900",
  neutral: "bg-muted text-muted-foreground",
};

/** Beside the chat, the lesson's name over the board; on a phone the chat's header has it, with the plan's state. */
export function BoardHeader({ title, length, children }: { children: ReactNode; length: string; title: string }) {
  return (
    <PaneBar>
      <h2 className="flex min-w-0 items-baseline gap-3">
        <span className="truncate text-xl font-semibold tracking-tight">{title}</span>
        <span className="shrink-0 text-[13px] font-normal text-muted-foreground">{length}</span>
      </h2>
      <div className="flex items-center gap-2.5">{children}</div>
    </PaneBar>
  );
}

/** Closes the board, giving the chat the room. */
export function CloseBoardButton({ onClose }: { onClose: () => void }) {
  return (
    <Button
      aria-label="Close the lesson"
      className="text-muted-foreground"
      size="icon-sm"
      variant="ghost"
      onClick={onClose}
    >
      <XIcon />
    </Button>
  );
}

/** On a phone, the plan's next step across the foot of the Lesson tab. */
export function PhoneFoot({ children }: { children: ReactNode }) {
  return (
    <footer className="sticky -bottom-5 z-20 -mx-4 mt-auto -mb-5 border-t bg-card px-3 pt-2.5 pb-3.5 sm:-mx-6 sm:px-6">
      {children}
    </footer>
  );
}

export function StatusPill({ status }: { status: PlanStatus }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", PILL_TONE[status.tone])}>{status.label}</span>
  );
}

/** A plan change not yet carried into the materials, and the ways to settle it. */
export function ChangedPlanNotice({ children }: { children: ReactNode }) {
  return (
    <aside
      className={cn("mb-4 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm text-amber-900", AMBER)}
    >
      <span className="flex-1">The plan changed. The parts marked below follow the old plan.</span>
      {children}
    </aside>
  );
}

/** A round button at one edge of the board that scrolls it a screen that way. */
const SCROLL_SIDES = {
  back: { label: "Earlier steps", Icon: ChevronLeftIcon, place: "left-30" },
  forward: { label: "Later steps", Icon: ChevronRightIcon, place: "right-1" },
};

function ScrollButton({ side, onClick }: { onClick: () => void; side: keyof typeof SCROLL_SIDES }) {
  const { label, Icon, place } = SCROLL_SIDES[side];
  return (
    <Button
      aria-label={label}
      className={cn("absolute top-1/2 z-20 -translate-y-1/2 rounded-full bg-card shadow-sm", place)}
      size="icon-sm"
      variant="outline"
      onClick={onClick}
    >
      <Icon />
    </Button>
  );
}

/** The lesson as a table: plan steps across the top, one material on each row; it scrolls sideways when they do not fit. */
export function BoardTable({ steps, children }: { children: ReactNode; steps: number }) {
  const size = { minWidth: boardMinWidth(steps) };
  const { watch, room, back, forward } = useSideScroll();
  return (
    <div className="relative">
      <div ref={watch} className="-mx-1 overflow-x-auto">
        <table className="w-full table-fixed border-separate border-spacing-2.5" style={size}>
          {children}
        </table>
      </div>
      {room.back && <ScrollButton side="back" onClick={back} />}
      {room.forward && <ScrollButton side="forward" onClick={forward} />}
    </div>
  );
}

/** The materials' names stay in view while the steps scroll sideways under them. */
export const PINNED = "sticky left-0 z-10 bg-background";

/**
 * A board cell's table slot. The 1px height lets the card inside fill the row, so every card in a
 * row is as tall as the tallest.
 */
export const SLOT = "h-px p-0 align-top";

/** One plan step at the head of its column. */
export function StepCard({ column }: { column: StepColumn }) {
  const box = column.changed ? AMBER : "border-[#d3dee5] bg-[#e4ecf1]";
  const label = column.changed ? "text-amber-800" : "text-muted-foreground";
  return (
    <div className={cn("flex h-full min-h-20 min-w-0 flex-col gap-1 rounded-xl border px-3 py-2.5 text-left", box)}>
      <span className={cn("flex justify-between font-mono text-[0.7rem] tracking-wide uppercase", label)}>
        <span>{column.label}</span>
        {column.time && <span>{column.time}</span>}
      </span>
      <span className="text-sm leading-snug font-semibold break-words">{column.title}</span>
      {column.summary && <span className="line-clamp-2 text-xs text-muted-foreground">{column.summary}</span>}
    </div>
  );
}

/** The plan's steps so far while the agent writes it, then a pulsing card for what is still to come. */
export function WritingSteps({ columns }: { columns: StepColumn[] }) {
  return (
    <ol aria-label="The plan so far" className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-2.5 p-1">
      {columns.map((column) => (
        <li key={column.id}>
          <StepCard column={column} />
        </li>
      ))}
      <li
        aria-hidden
        className="min-h-20 animate-pulse rounded-xl border border-dashed border-[#d3dee5] bg-[#e4ecf1]/50"
      />
    </ol>
  );
}

/** A material's name at the start of its row, and a way to open the whole of it. */
export function RowHeading({
  label,
  count,
  onOpen,
}: {
  count: null | string;
  label: string;
  onOpen: (() => void) | null;
}) {
  return (
    <span className="flex flex-col gap-0.5 pt-2 text-left">
      <span className="text-sm font-semibold">{label}</span>
      {count && <span className="text-xs font-normal text-muted-foreground">{count}</span>}
      {onOpen && (
        <button className="self-start text-xs font-medium text-primary hover:underline" type="button" onClick={onOpen}>
          Open ›
        </button>
      )}
    </span>
  );
}

const PART_LABEL = "self-start text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase";

/** On a phone, a material's name over its part, in small capitals; it opens the whole material once made. */
export function PartLabel({ heading, onOpen }: { heading: string; onOpen: (() => void) | null }) {
  if (onOpen === null) {
    return <h3 className={PART_LABEL}>{heading}</h3>;
  }
  return (
    <h3 className={PART_LABEL}>
      <button className="uppercase hover:text-foreground" type="button" onClick={onOpen}>
        {heading}
      </button>
    </h3>
  );
}

function WritingBars() {
  return (
    <span aria-label="Writing" className="flex flex-col gap-1.5 pt-1" role="status">
      <span className="h-1.5 w-full animate-pulse rounded bg-muted" />
      <span className="h-1.5 w-4/5 animate-pulse rounded bg-muted" />
      <span className="h-1.5 w-1/2 animate-pulse rounded bg-muted" />
    </span>
  );
}

const CELL = "flex h-full min-h-24 min-w-0 flex-col gap-1.5 rounded-xl px-3 py-2.5 text-xs leading-relaxed";

type DoneView = Extract<CellView, { kind: "done" }>;

/** The first slide's title on a small slide, the other slides' titles on one line, and the count. */
function SlidesBody({ cell }: { cell: DoneView }) {
  return (
    <>
      {cell.title && (
        <span className="flex h-12 items-center truncate rounded-md border border-[#cfd6dc] bg-[#fbfcfd] px-2 text-[0.8rem] font-semibold text-foreground">
          {cell.title}
        </span>
      )}
      <span className="truncate text-muted-foreground">{cell.inOneLine}</span>
      {/* On a phone the part's heading counts the slides already. */}
      <span className="mt-auto text-[0.7rem] text-muted-foreground in-data-pager:hidden">{cell.countText}</span>
    </>
  );
}

function TextBody({ cell }: { cell: DoneView }) {
  return (
    <>
      {cell.title && <span className="truncate text-[0.8rem] font-semibold text-foreground">{cell.title}</span>}
      {cell.lines.map((line, index) => (
        <span key={index} className="line-clamp-3 break-words">
          {line}
        </span>
      ))}
    </>
  );
}

function DoneCell({ cell }: { cell: DoneView }) {
  const box = cell.changed ? AMBER : "border-border bg-card";
  const body = cell.look === "slides" ? <SlidesBody cell={cell} /> : <TextBody cell={cell} />;
  return (
    <div className={cn(CELL, "border text-foreground/80", box)}>
      {cell.changed && <span className="text-[0.7rem] font-medium text-amber-800">Will be rewritten</span>}
      {body}
    </div>
  );
}

/** A material's part for one step: written, being written, waiting its turn, or none. */
export function PartCell({ cell }: { cell: CellView }) {
  switch (cell.kind) {
    case "done":
      return <DoneCell cell={cell} />;
    case "none":
      return null;
    case "waiting":
      return <div className={cn(CELL, "border border-dashed border-border")} />;
    case "writing":
      return (
        <div className={cn(CELL, "border border-foreground/25 bg-card")}>
          <WritingBars />
        </div>
      );
    default:
      return assertNever(cell);
  }
}

/** What else the lesson can have, each a new row once made. */
export function AddToLesson({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Add to this lesson" className="flex flex-wrap items-center gap-2 pt-2">
      <span className="text-xs text-muted-foreground">Add to this lesson</span>
      {children}
    </nav>
  );
}

export function AddChip({ label, onAdd }: { label: string; onAdd: () => void }) {
  return (
    <button
      className="rounded-full border border-border bg-card px-3 py-1 text-xs hover:bg-muted"
      type="button"
      onClick={onAdd}
    >
      + {label}
    </button>
  );
}
