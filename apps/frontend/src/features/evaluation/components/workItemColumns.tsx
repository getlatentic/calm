import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/shared/components/ui/badge";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { WorkItem } from "../types";

import { WORK_KIND_LABEL, workItemHref } from "../services/workItems";

function StatusBadge({ done }: { done: boolean }) {
  const variant = done ? "success" : "outline";
  const label = done ? "Completed" : "To rate";
  return <Badge variant={variant}>{label}</Badge>;
}

function OpenLink({ item }: { item: WorkItem }) {
  const label = item.done ? "Review" : "Open";
  return (
    <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={workItemHref(item)}>
      {label}
    </Link>
  );
}

/** The rater's queue columns; each row opens its item. */
export const WORK_ITEM_COLUMNS: ColumnDef<WorkItem>[] = [
  {
    id: "item",
    header: "Item",
    meta: { className: "max-w-sm", cellClassName: "font-medium text-foreground" },
    cell: ({ row }) => row.original.label,
  },
  {
    id: "type",
    header: "Type",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row }) => WORK_KIND_LABEL[row.original.kind],
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge done={row.original.done} />,
  },
  {
    id: "open",
    meta: { className: "text-right" },
    cell: ({ row }) => <OpenLink item={row.original} />,
  },
];
