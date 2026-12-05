import type { ReactNode } from "react";

import { Skeleton } from "@/shared/components/ui/skeleton";
import { TableCell, TableRow } from "@/shared/components/ui/table";
import { cn } from "@/shared/lib/utils";

const SKELETON_ROWS = 8;

/** Placeholder rows while the first rows load; hidden from assistive technology. */
export function SkeletonRows({ columnIds }: { columnIds: readonly string[] }) {
  return Array.from({ length: SKELETON_ROWS }, (_, index) => (
    <TableRow key={index} aria-hidden="true">
      {columnIds.map((id) => (
        <TableCell key={id}>
          <Skeleton className="h-4 w-full max-w-40" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

const MESSAGE_TONE = {
  error: "text-destructive",
  empty: "text-muted-foreground",
} as const;

/** One row across the table that says why there are no rows. */
export function MessageRow({
  tone,
  columnCount,
  children,
}: {
  children: ReactNode;
  columnCount: number;
  tone: keyof typeof MESSAGE_TONE;
}) {
  return (
    <TableRow>
      <TableCell className={cn("h-24 text-center text-sm", MESSAGE_TONE[tone])} colSpan={columnCount}>
        {children}
      </TableCell>
    </TableRow>
  );
}

/** Stands in for the rows scrolled out of view, so the scroll bar keeps the full length. */
export function SpacerRow({ columnCount, height }: { columnCount: number; height: number }) {
  if (height <= 0) {
    return null;
  }
  return (
    <tr aria-hidden="true">
      <td colSpan={columnCount} style={{ height }} />
    </tr>
  );
}
