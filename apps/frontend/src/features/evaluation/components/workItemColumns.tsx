import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/shared/components/ui/badge";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { WORK_KIND_LABEL, workItemHref } from "../services/workItems";
import type { WorkItem } from "../types";

/** The rater's queue columns; each row opens its item. */
export const WORK_ITEM_COLUMNS: ColumnDef<WorkItem>[] = [
  { id: "item", header: "Item", meta: { className: "max-w-sm", cellClassName: "font-medium text-foreground" }, cell: ({ row }) => row.original.label },
  { id: "type", header: "Type", meta: { cellClassName: "text-muted-foreground" }, cell: ({ row }) => WORK_KIND_LABEL[row.original.kind] },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.original.done ? "success" : "outline"}>{row.original.done ? "Completed" : "To rate"}</Badge>
    ),
  },
  {
    id: "open",
    meta: { className: "text-right" },
    cell: ({ row }) => (
      <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={workItemHref(row.original)}>
        {row.original.done ? "Review" : "Open"}
      </Link>
    ),
  },
];
