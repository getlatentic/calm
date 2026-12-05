import { type ColumnDef, flexRender, type Header } from "@tanstack/react-table";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { assertNever } from "@/shared/lib/assertNever";
import { cn } from "@/shared/lib/utils";

import type { TableView } from "./tableView";

import { MessageRow, SkeletonRows, SpacerRow } from "./DataTableParts";
import { useDataTableRows } from "./useDataTableRows";

import "./columnMeta";

/** How tall the table is: as tall as its rows, up to the rest of a list page; or a bounded box inside a longer page. */
const HEIGHT = {
  fill: "min-h-0 flex-initial overflow-auto",
  bounded: "max-h-[28rem] overflow-auto",
} as const;

/** As shadcn's data table: the table inside a rounded, bordered box. */
const BOX = "rounded-lg border bg-card";

/** The row's classes: relative, so a link stretched over its row stays within the row; flashed when highlighted. */
function rowClassName(rowId: string, highlightRowId: null | string | undefined) {
  return cn("relative", rowId === highlightRowId && "animate-highlight");
}

function headerContent<Row>(header: Header<Row, unknown>) {
  if (header.isPlaceholder) {
    return null;
  }
  return flexRender(header.column.columnDef.header, header.getContext());
}

/** What takes the place of the rows while the table has none to show. */
function ViewNotice<Row>({ view, columnIds }: { columnIds: readonly string[]; view: TableView<Row> }) {
  switch (view.state) {
    case "empty":
    case "error":
      return (
        <MessageRow columnCount={columnIds.length} tone={view.state}>
          {view.message}
        </MessageRow>
      );
    case "loading":
      return <SkeletonRows columnIds={columnIds} />;
    case "rows":
      return null;
    default:
      return assertNever(view);
  }
}

type TableModel<Row> = ReturnType<typeof useDataTableRows<Row>>;

function HeaderGroups<Row>({ table }: { table: TableModel<Row>["table"] }) {
  // TanStack Table returns mutable objects the compiler must not cache.
  "use no memo";
  return (
    <TableHeader className="sticky top-0 z-10 bg-card">
      {table.getHeaderGroups().map((group) => (
        <TableRow key={group.id}>
          {group.headers.map((header) => (
            <TableHead key={header.id} className={header.column.columnDef.meta?.className}>
              {headerContent(header)}
            </TableHead>
          ))}
        </TableRow>
      ))}
    </TableHeader>
  );
}

type VisibleRows<Row> = Pick<TableModel<Row>, "items" | "measureElement" | "rows">;

function VisibleRowCells<Row>({
  visible,
  highlightRowId,
}: {
  highlightRowId: null | string | undefined;
  visible: VisibleRows<Row>;
}) {
  // TanStack Table and Virtual return mutable objects the compiler must not cache.
  "use no memo";
  const { rows, items, measureElement } = visible;
  return items.map((item) => {
    const row = rows[item.index];
    return (
      <TableRow
        key={row.id}
        ref={measureElement}
        className={rowClassName(row.id, highlightRowId)}
        data-index={item.index}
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
  });
}

/**
 * Shadcn's data table: TanStack Table columns over shadcn's Table, with a header that stays put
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
  getRowId: (row: Row) => string;
  height?: keyof typeof HEIGHT;
  /** A row to flash once, such as a record just created. */
  highlightRowId?: null | string;
  /** Names the table for assistive technology. */
  label: string;
  view: TableView<Row>;
}) {
  // TanStack Table and Virtual return mutable objects the compiler must not cache.
  "use no memo";
  const { scroller, table, rows, items, measureElement, padding, columnIds } = useDataTableRows({
    columns,
    view,
    getRowId,
  });
  const columnCount = columnIds.length;

  return (
    <Table aria-label={label} containerClassName={cn(BOX, HEIGHT[height])} containerRef={scroller}>
      <HeaderGroups table={table} />
      <TableBody>
        <ViewNotice columnIds={columnIds} view={view} />
        <SpacerRow columnCount={columnCount} height={padding.top} />
        <VisibleRowCells highlightRowId={highlightRowId} visible={{ rows, items, measureElement }} />
        <SpacerRow columnCount={columnCount} height={padding.bottom} />
      </TableBody>
    </Table>
  );
}
