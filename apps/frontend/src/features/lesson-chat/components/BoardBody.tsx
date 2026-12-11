import type { ReactNode } from "react";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

import type { StepJump, StepPage } from "../lib/boardPages";
import type { CellView, RowView, StepCell, StepColumn } from "../lib/boardView";

import { BoardTable, PartCell, PartLabel, PINNED, RowHeading, SLOT, StepCard } from "./BoardParts";

export type OpenRow = (row: RowView) => (() => void) | null;

function LessonWideCell({ cell, span }: { cell: CellView; span: number }) {
  return (
    <td className={SLOT} colSpan={span}>
      <PartCell cell={cell} />
    </td>
  );
}

function StepCells({ cells }: { cells: StepCell[] }) {
  return cells.map((step) => (
    <td key={step.stepId} className={SLOT}>
      <PartCell cell={step.cell} />
    </td>
  ));
}

function BoardRow({ row, span, onOpen }: { onOpen: (() => void) | null; row: RowView; span: number }) {
  const cells = row.lessonWide ? <LessonWideCell cell={row.lessonWide} span={span} /> : <StepCells cells={row.cells} />;
  return (
    <tr>
      <th className={`${PINNED} p-0 align-top font-normal`} scope="row">
        <RowHeading count={row.count} label={row.label} onOpen={onOpen} />
      </th>
      {cells}
    </tr>
  );
}

/** On a wide screen: every step across, every material down. */
export function BoardGrid({ columns, rows, openOf }: { columns: StepColumn[]; openOf: OpenRow; rows: RowView[] }) {
  return (
    <BoardTable steps={columns.length}>
      <colgroup>
        <col className="w-28" />
        {columns.map((column) => (
          <col key={column.id} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <td className={PINNED} />
          {columns.map((column) => (
            <th key={column.id} className={`${SLOT} font-normal`} scope="col">
              <StepCard column={column} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <BoardRow key={row.type} row={row} span={columns.length} onOpen={openOf(row)} />
        ))}
      </tbody>
    </BoardTable>
  );
}

type Move = { onGo: (step: number) => void; onNext: () => void; onPrevious: () => void };

/** One step in the jump row, outlined darker when it is the step shown. */
function JumpButton({ jump, onGo }: { jump: StepJump; onGo: () => void }) {
  const current = jump.current ? ("step" as const) : undefined;
  return (
    <Button
      aria-current={current}
      aria-label={jump.title}
      className="h-11 w-full font-mono text-xs uppercase aria-[current=step]:border-foreground/60"
      variant="outline"
      onClick={onGo}
    >
      {jump.label}
    </Button>
  );
}

/** Every step, to jump straight to one. */
function StepJumps({ jumps, onGo }: { jumps: StepJump[]; onGo: (step: number) => void }) {
  return (
    <ol className="grid auto-cols-fr grid-flow-col gap-1.5 overflow-x-auto">
      {jumps.map((jump, at) => (
        <li key={jump.id}>
          <JumpButton jump={jump} onGo={() => onGo(at)} />
        </li>
      ))}
    </ol>
  );
}

/** Previous or next, big enough to tap: 44px. */
function PagerButton({
  label,
  disabled,
  onClick,
  children,
}: {
  children: ReactNode;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button aria-label={label} className="size-11 bg-card" disabled={disabled} variant="outline" onClick={onClick}>
      {children}
    </Button>
  );
}

function PagerControls({ page, move }: { move: Move; page: StepPage }) {
  return (
    <nav aria-label="Lesson steps" className="flex flex-col gap-2">
      <StepJumps jumps={page.jumps} onGo={move.onGo} />
      <div className="flex items-center justify-between">
        <PagerButton disabled={page.isFirst} label="Previous step" onClick={move.onPrevious}>
          <ChevronLeftIcon />
        </PagerButton>
        <span className="text-[13px] text-muted-foreground">{page.where}</span>
        <PagerButton disabled={page.isLast} label="Next step" onClick={move.onNext}>
          <ChevronRightIcon />
        </PagerButton>
      </div>
    </nav>
  );
}

/** On a phone: one step at a time, with each material's part for it underneath. */
export function StepPager({ page, move, openOf }: { move: Move; openOf: OpenRow; page: StepPage }) {
  return (
    <section data-pager aria-label={page.column.title} className="flex flex-col gap-3">
      <PagerControls move={move} page={page} />
      <StepCard column={page.column} />
      {page.parts.map((part) => (
        <div key={part.row.type} className="flex flex-col gap-1.5">
          <PartLabel heading={part.heading} onOpen={openOf(part.row)} />
          <PartCell cell={part.cell} />
        </div>
      ))}
    </section>
  );
}
