import { type ColumnDef, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

import type { TableView } from "./tableView";

import { virtualPadding } from "./virtualPadding";

const ROW_ESTIMATE_PX = 52;

/** The table's rows from TanStack Table, of which only those in view are rendered, with the padding that keeps them in place. */
export function useDataTableRows<Row>({
  columns,
  view,
  getRowId,
}: {
  columns: ColumnDef<Row>[];
  getRowId: (row: Row) => string;
  view: TableView<Row>;
}) {
  // TanStack Table and Virtual return mutable objects the compiler must not cache.
  "use no memo";
  const scroller = useRef<HTMLDivElement>(null);
  // The directive above already keeps the compiler off this hook, which is what the rule asks for.
  // eslint-disable-next-line react-hooks/incompatible-library -- the "use no memo" directive keeps the compiler off this hook
  const table = useReactTable({
    data: view.state === "rows" ? view.rows : [],
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
  });
  const { rows } = table.getRowModel();
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_ESTIMATE_PX,
    overscan: 8,
  });
  const items = virtualizer.getVirtualItems();
  const columnIds = table.getVisibleLeafColumns().map((column) => column.id);

  return {
    scroller,
    table,
    rows,
    items,
    measureElement: virtualizer.measureElement,
    padding: virtualPadding(items, virtualizer.getTotalSize()),
    columnIds,
  };
}
