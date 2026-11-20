import "./columnMeta";

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { cn } from "@/shared/lib/utils";

import type { TableView } from "./tableView";

const ROW_ESTIMATE_PX = 52;
const SKELETON_ROWS = 8;

/** How tall the table is: as tall as its rows, up to the rest of a list page; or a bounded box inside a longer page. */
const HEIGHT = {
  fill: "min-h-0 flex-initial overflow-auto",
  bounded: "max-h-[28rem] overflow-auto",
} as const;

/** As shadcn's data table: the table inside a rounded, bordered box. */
const BOX = "rounded-lg border bg-card";

/**
 * shadcn's data table: TanStack Table columns over shadcn's Table, with a header that stays put
 * while the body scrolls within the box, and only the rows in view rendered. Loading shows
 * skeleton rows; an error or an empty list shows its message in place of the rows.
 */
export function DataTable<Row>({
  columns,
  view,
  getRowId,
  height = "fill",
  label,
  highlightRowId,
}: {
  columns: ColumnDef<Row>[];
  view: TableView<Row>;
  getRowId: (row: Row) => string;
  height?: keyof typeof HEIGHT;
  /** Names the table for assistive technology. */
  label: string;
  /** A row to flash once, such as a record just created. */
  highlightRowId?: string | null;
}) {
  "use no memo"; // TanStack Table and Virtual return mutable objects the compiler must not cache.
  const scroller = useRef<HTMLDivElement>(null);
  // The directive above already keeps the compiler off this component, which is what the rule asks for.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: view.state === "rows" ? view.rows : [],
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
  });
  const rows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_ESTIMATE_PX,
    overscan: 8,
  });
  const items = virtualizer.getVirtualItems();
  const padTop = items[0]?.start ?? 0;
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0;
  const columnCount = table.getVisibleLeafColumns().length;

  return (
    <Table aria-label={label} containerRef={scroller} containerClassName={cn(BOX, HEIGHT[height])}>
      <TableHeader className="sticky top-0 z-10 bg-card">
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id}>
            {group.headers.map((header) => (
              <TableHead key={header.id} className={header.column.columnDef.meta?.className}>
                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {view.state === "loading"
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <TableRow key={index} aria-hidden="true">
                {table.getVisibleLeafColumns().map((column) => (
                  <TableCell key={column.id}>
                    <Skeleton className="h-4 w-full max-w-40" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          : null}
        {view.state === "error" || view.state === "empty" ? (
          <TableRow>
            <TableCell
              colSpan={columnCount}
              className={cn("h-24 text-center text-sm", view.state === "error" ? "text-destructive" : "text-muted-foreground")}
            >
              {view.message}
            </TableCell>
          </TableRow>
        ) : null}
        {padTop > 0 ? (
          <tr aria-hidden="true">
            <td colSpan={columnCount} style={{ height: padTop }} />
          </tr>
        ) : null}
        {items.map((item) => {
          const row = rows[item.index];
          return (
            <TableRow
              key={row.id}
              data-index={item.index}
              ref={virtualizer.measureElement}
              // Relative, so a link stretched over its row stays within the row.
              className={cn("relative", row.id === highlightRowId && "animate-highlight")}
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  className={cn(cell.column.columnDef.meta?.className, cell.column.columnDef.meta?.cellClassName)}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          );
        })}
        {padBottom > 0 ? (
          <tr aria-hidden="true">
            <td colSpan={columnCount} style={{ height: padBottom }} />
          </tr>
        ) : null}
      </TableBody>
    </Table>
  );
}
